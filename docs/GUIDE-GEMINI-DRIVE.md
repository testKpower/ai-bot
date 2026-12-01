# Panduan: Bot AI dari Dokumen Google Drive (Gemini API + File Search)

Hasil akhir: bot yang menjawab pertanyaan berdasarkan dokumen di Google Drive,
ditampilkan lewat halaman web (`client/`) yang di-embed dev ke popup dashboard
dengan `<iframe>`.

```
Google Drive ──(Drive API)──> server/sync.js ──> File Search store (Gemini)
                                                        ▲
Dashboard ─ popup ─ iframe ─> client (React) ─> POST /api/chat (server/index.js)
```

Referensi resmi:
- File Search: https://aistudio.google.com/docs/file-search
- Harga: https://aistudio.google.com/docs/pricing
- Drive API: https://developers.google.com/drive/api

> Catatan: kode di bawah mengikuti contoh di dokumentasi File Search saat panduan
> ini ditulis. Nama model dan bentuk respons bisa berubah, jadi cocokkan dengan
> dokumentasi bila ada error.

---

## Langkah 1. API key Gemini

1. Buka https://aistudio.google.com dan login dengan akun Google.
2. Klik **Get API key** → **Create API key**.
3. Simpan di `server/.env` (jangan di folder `client/`, jangan di-commit):

```
GEMINI_API_KEY=isi_key_kamu
GEMINI_MODEL=gemini-3.5-flash-lite
```

Pilih model yang ada di daftar "Supported models" pada halaman File Search.
Model Flash-Lite biasanya paling murah.

## Langkah 2. Akses Google Drive (service account)

1. Buka https://console.cloud.google.com, buat project (atau pakai yang ada).
2. **APIs & Services → Library**, cari **Google Drive API**, klik **Enable**.
3. **IAM & Admin → Service Accounts → Create service account**. Beri nama
   `drive-reader`. Tidak perlu role.
4. Buka service account itu → tab **Keys → Add key → Create new key → JSON**.
   Simpan file sebagai `server/service-account.json`.
5. Salin email service account (`...@...iam.gserviceaccount.com`).
6. Di Google Drive, **Share** folder dokumen ke email itu dengan akses **Viewer**.
7. Salin ID folder dari URL: `drive.google.com/drive/folders/<FOLDER_ID>`.

Tambahkan ke `server/.env`:

```
DRIVE_FOLDER_ID=isi_folder_id
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
```

Tambahkan ke `.gitignore`:

```
server/.env
server/service-account.json
```

Hanya taruh dokumen yang boleh dibaca semua pengguna dashboard di folder itu.

## Langkah 3. Setup folder server

```bash
mkdir server && cd server
npm init -y
npm i express cors dotenv @google/genai googleapis
```

Di `server/package.json` tambahkan `"type": "module"` dan script:

```json
"scripts": { "sync": "node sync.js", "start": "node index.js" }
```

## Langkah 4. Sinkronisasi Drive → File Search (`server/sync.js`)

Gemini tidak membaca Drive langsung. Skrip ini mengunduh file dari Drive
(Google Docs diekspor ke teks, Sheets ke CSV, file lain diunduh apa adanya),
lalu mengunggahnya ke File Search store.

```js
import 'dotenv/config'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { google } from 'googleapis'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const auth = new google.auth.GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/drive.readonly'],
})
const drive = google.drive({ version: 'v3', auth })

const EXPORT = {
  'application/vnd.google-apps.document': { mime: 'text/plain', ext: '.txt' },
  'application/vnd.google-apps.spreadsheet': { mime: 'text/csv', ext: '.csv' },
}

async function listFiles(folderId) {
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType)',
    pageSize: 200,
  })
  return res.data.files
}

async function download(file, dir) {
  const exp = EXPORT[file.mimeType]
  if (file.mimeType.startsWith('application/vnd.google-apps.')) {
    if (!exp) return null // Slides, Forms, folder, dll. dilewati
    const dest = path.join(dir, file.name + exp.ext)
    const res = await drive.files.export(
      { fileId: file.id, mimeType: exp.mime },
      { responseType: 'stream' }
    )
    await new Promise((ok, fail) =>
      res.data.pipe(fs.createWriteStream(dest)).on('finish', ok).on('error', fail))
    return dest
  }
  const dest = path.join(dir, file.name)
  const res = await drive.files.get(
    { fileId: file.id, alt: 'media' },
    { responseType: 'stream' }
  )
  await new Promise((ok, fail) =>
    res.data.pipe(fs.createWriteStream(dest)).on('finish', ok).on('error', fail))
  return dest
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-'))
const store = await ai.fileSearchStores.create({
  config: { displayName: 'dashboard-docs' },
})

for (const file of await listFiles(process.env.DRIVE_FOLDER_ID)) {
  const local = await download(file, dir)
  if (!local) { console.log('skip', file.name); continue }
  let op = await ai.fileSearchStores.uploadToFileSearchStore({
    file: local,
    fileSearchStoreName: store.name,
    config: { displayName: file.name },
  })
  while (!op.done) {
    await new Promise((r) => setTimeout(r, 5000))
    op = await ai.operations.get({ operation: op })
  }
  console.log('indexed', file.name)
}

console.log('\nTambahkan ke server/.env:\nFILE_SEARCH_STORE=' + store.name)
```

Jalankan sekali: `npm run sync`, lalu salin `FILE_SEARCH_STORE=...` ke `.env`.
Setiap sync membuat store baru. Kalau dokumen berubah, jalankan lagi, ganti
nilai di `.env`, dan hapus store lama agar tidak memakan kuota 1 GB tier Free.

## Langkah 5. Endpoint chat (`server/index.js`)

```js
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const app = express()
app.use(express.json({ limit: '50kb' }))
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || false }))

app.post('/api/chat', async (req, res) => {
  const question = String(req.body?.message || '').trim().slice(0, 2000)
  if (!question) return res.status(400).json({ error: 'message wajib diisi' })

  try {
    const interaction = await ai.interactions.create({
      model: process.env.GEMINI_MODEL,
      input: question,
      tools: [{
        type: 'file_search',
        file_search_store_names: [process.env.FILE_SEARCH_STORE],
      }],
    })

    let text = ''
    const sources = new Set()
    for (const step of interaction.steps) {
      if (step.type !== 'model_output') continue
      for (const block of step.content || []) {
        if (block.type !== 'text') continue
        text += block.text
        for (const a of block.annotations || []) {
          if (a.type === 'file_citation') sources.add(a.file_name)
        }
      }
    }
    res.json({ reply: text, sources: [...sources] })
  } catch (err) {
    console.error(err)
    res.status(502).json({ error: 'Gagal memanggil AI' })
  }
})

app.listen(process.env.PORT || 3001, () => console.log('API siap'))
```

Tambahkan di `.env`: `ALLOWED_ORIGIN=http://localhost:5173` (ganti dengan domain
dashboard saat produksi).

Tes cepat:

```bash
npm start
curl -X POST localhost:3001/api/chat -H 'Content-Type: application/json' \
  -d '{"message":"Apa isi dokumen tentang cuti?"}'
```

## Langkah 6. Hubungkan UI (`client/`)

Di `client/vite.config.js`, tambahkan proxy agar lokal tanpa CORS:

```js
server: { proxy: { '/api': 'http://localhost:3001' } },
```

Di `client/src/App.jsx`, ganti `handleSend` dengan:

```js
const API = import.meta.env.VITE_API_URL || ''

const handleSend = async (text) => {
  const id = Date.now()
  setMessages((p) => [...p, { id, role: 'user', text }])
  try {
    const r = await fetch(`${API}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    })
    const d = await r.json()
    if (!r.ok) throw new Error(d.error)
    const src = d.sources?.length ? `\n\nSumber: ${d.sources.join(', ')}` : ''
    setMessages((p) => [...p, { id: id + 1, role: 'assistant', text: d.reply + src }])
  } catch {
    setMessages((p) => [...p, { id: id + 1, role: 'assistant', text: 'Maaf, terjadi kesalahan.' }])
  }
}
```

Jalankan dua terminal: `npm start` di `server/`, `npm run dev` di `client/`.

## Langkah 7. Deploy

GitHub Pages hanya untuk file statis, jadi dipecah dua:

| Bagian | Tempat | Catatan |
| --- | --- | --- |
| `client/` | GitHub Pages (sudah jalan) | Set `VITE_API_URL` ke URL backend saat build |
| `server/` | Cloud Run / Render / Railway | Isi env var di dashboard host, bukan di repo |

Untuk `VITE_API_URL` di GitHub Actions, tambahkan di step build:
`env: { VITE_API_URL: ${{ vars.VITE_API_URL }} }` dan isi di Settings →
Secrets and variables → Actions → Variables.

Di host backend, set `ALLOWED_ORIGIN=https://testkpower.github.io`.

## Langkah 8. Untuk dev yang memasang popup

Dev hanya perlu meng-embed halaman bot:

```html
<iframe src="https://testkpower.github.io/ai-bot/" style="width:100%;height:100%;border:0"></iframe>
```

Minta mereka tidak menaruh API key di dashboard. Semua panggilan AI lewat server.

## Checklist keamanan

- `.env` dan `service-account.json` tidak ada di git (`git status` harus bersih dari file itu).
- Folder Drive hanya berisi dokumen yang boleh dilihat semua pengguna bot.
- Batasi akses `/api/chat`: minimal CORS ke domain dashboard, idealnya token
  dari dashboard dan rate limit (`express-rate-limit`), supaya kuota API tidak
  habis dipakai orang lain.
- Cek harga dan batas tier Free sebelum rilis: https://aistudio.google.com/docs/pricing
