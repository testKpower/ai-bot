# Panduan: Backend gratis di Cloudflare Workers

Hasil akhir:

```
https://testkpower.github.io/ai-bot/  ──>  https://ai-bot.<akunmu>.workers.dev/api/chat  ──>  Gemini
        (halaman chat, GitHub Pages)            (Worker, menyimpan API key sebagai secret)
```

- Pengguna tetap membuka `testkpower.github.io`. Tidak perlu beli domain.
- API key hanya ada di Cloudflare, tidak pernah sampai ke browser.
- Siapa pun bisa mencoba tanpa memasukkan key.
- Gratis (paket Workers Free, sekitar 100 ribu request per hari), tanpa kartu kredit.

Kode Worker ada di folder `worker/`. Semua perintah di bawah dijalankan
**di Mac-mu**, di folder `worker/`.

---

## 1. Daftar akun Cloudflare

1. Buka https://dash.cloudflare.com/sign-up
2. Daftar dengan email dan password, lalu verifikasi email.
3. Tidak perlu menambahkan domain atau memilih paket berbayar. Lewati saja.

## 2. Login dari terminal

```bash
cd worker
npm install
npx wrangler login
```

Browser terbuka. Klik **Allow** untuk memberi izin. Terminal akan menampilkan
"Successfully logged in".

Cek: `npx wrangler whoami` menampilkan email akunmu.

## 3. Simpan rahasia di Cloudflare

Jalankan satu per satu. Setiap perintah meminta nilai; tempel lalu Enter.
Nilainya tidak tampil di layar dan tidak tersimpan di repo.

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put FILE_SEARCH_STORE
```

- `GEMINI_API_KEY`: sebaiknya key **baru** dari Google AI Studio.
- `FILE_SEARCH_STORE`: nilai dari `server/.env`, formatnya `fileSearchStores/...`.

Kalau ditanya "create a new Worker?", jawab **Y**.

## 4. Deploy

```bash
npm run deploy
```

Di akhir muncul alamat seperti:

```
https://ai-bot.<akunmu>.workers.dev
```

Catat alamat ini.

Tes dari terminal:

```bash
curl https://ai-bot.<akunmu>.workers.dev/api/health
```

Harus menjawab `{"ok":true}`.

## 5. Sambungkan ke GitHub Pages

1. Buka https://github.com/testKpower/ai-bot → **Settings** → **Secrets and variables**
   → **Actions** → tab **Variables** → **New repository variable**.
   - Name: `VITE_API_URL`
   - Value: `https://ai-bot.<akunmu>.workers.dev` (tanpa `/` di akhir)
2. Tab **Actions** → **Deploy to GitHub Pages** → **Run workflow**.
3. Tunggu 1 sampai 2 menit, buka https://testkpower.github.io/ai-bot/ (Cmd+Shift+R).

Panel **⚙ Pengaturan** tidak muncul lagi, karena halaman sekarang memakai Worker.

## 6. Widget di dashboard

```html
<script src="https://testkpower.github.io/ai-bot/widget.js"
        data-api="https://ai-bot.<akunmu>.workers.dev" defer></script>
```

Tambahkan domain dashboard ke `ALLOWED_ORIGIN` di `worker/wrangler.toml`
(dipisah koma), lalu `npm run deploy` lagi. Tanpa ini, Worker menolak
panggilan dari dashboard (error 403).

---

## Mengubah sesuatu nanti

| Mau mengubah | Caranya |
| --- | --- |
| Gaya jawaban bot | Edit `server/systemPrompt.js`, lalu `npm run deploy` di `worker/` |
| Model Gemini | Edit `GEMINI_MODEL` di `wrangler.toml`, lalu `npm run deploy` |
| Domain yang diizinkan | Edit `ALLOWED_ORIGIN` di `wrangler.toml`, lalu `npm run deploy` |
| Dokumen Drive berubah | `npm run sync` di `server/`, lalu `npx wrangler secret put FILE_SEARCH_STORE` dengan ID baru |
| Ganti API key | `npx wrangler secret put GEMINI_API_KEY` |

## Tes lokal (opsional)

```bash
cp .dev.vars.example .dev.vars   # isi key dan store
npm run dev                      # Worker jalan di http://localhost:8787
```

`.dev.vars` sudah ada di `.gitignore`.

## Melihat log dan error

```bash
npx wrangler tail
```

Atau di dashboard Cloudflare: **Workers & Pages** → `ai-bot` → **Logs**.

| Gejala | Penyebab umum |
| --- | --- |
| `{"error":"Origin tidak diizinkan"}` (403) | Domain halaman belum ada di `ALLOWED_ORIGIN` |
| `{"error":"Server belum dikonfigurasi"}` (503) | Secret belum di-set (langkah 3) |
| `{"error":"Gagal memanggil AI"}` (502) | Key salah atau kuota Gemini habis. Cek `npx wrangler tail` |
| Halaman masih minta API key | `VITE_API_URL` belum diisi atau workflow belum dijalankan ulang |

## Batasan keamanan

- Worker hanya melayani halaman dari domain di `ALLOWED_ORIGIN`. Ini menahan
  situs lain memakai bot lewat browser, tapi orang yang sengaja memanggil
  dengan alat seperti `curl` bisa memalsukan header Origin.
- Jadi alamat Worker tetap jangan disebar. Untuk pemakaian lebih luas, tambahkan
  login atau token dan batas jumlah request per pengguna.
- Detail error Gemini hanya tercatat di log Worker, tidak dikirim ke pengguna.
