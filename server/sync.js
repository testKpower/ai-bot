import 'dotenv/config'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { google } from 'googleapis'
import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const auth = new google.auth.GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/drive.readonly'],
})
const drive = google.drive({ version: 'v3', auth })

// Google Docs/Sheets harus diekspor; file lain (PDF, txt, dll.) diunduh apa adanya
const EXPORT = {
  'application/vnd.google-apps.document': { mime: 'text/plain', ext: '.txt' },
  'application/vnd.google-apps.spreadsheet': { mime: 'text/csv', ext: '.csv' },
}

const MIME_BY_EXT = {
  '.md': 'text/markdown',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.pdf': 'application/pdf',
  '.json': 'application/json',
  '.html': 'text/html',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

// Gemini butuh mimeType eksplisit; file tanpa ekstensi dianggap teks biasa
function mimeFor(localPath, driveMime) {
  const byExt = MIME_BY_EXT[path.extname(localPath).toLowerCase()]
  if (byExt) return byExt
  if (driveMime && driveMime !== 'application/octet-stream' && !driveMime.startsWith('application/vnd.google-apps.')) return driveMime
  return 'text/plain'
}

const safeName = (n) => n.replace(/[\\/:*?"<>|]/g, '_')

async function listFiles(folderId) {
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: 'files(id,name,mimeType)',
    pageSize: 200,
  })
  return res.data.files ?? []
}

async function download(file, dir) {
  const isGoogleApp = file.mimeType.startsWith('application/vnd.google-apps.')
  if (isGoogleApp) {
    const exp = EXPORT[file.mimeType]
    if (!exp) return null // Slides, Forms, subfolder, dll. dilewati
    const dest = path.join(dir, safeName(file.name) + exp.ext)
    const res = await drive.files.export(
      { fileId: file.id, mimeType: exp.mime },
      { responseType: 'stream' }
    )
    await pipeline(res.data, fs.createWriteStream(dest))
    return dest
  }
  const dest = path.join(dir, safeName(file.name))
  const res = await drive.files.get(
    { fileId: file.id, alt: 'media' },
    { responseType: 'stream' }
  )
  await pipeline(res.data, fs.createWriteStream(dest))
  return dest
}

async function main() {
  if (!process.env.GEMINI_API_KEY || !process.env.DRIVE_FOLDER_ID) {
    throw new Error('GEMINI_API_KEY dan DRIVE_FOLDER_ID wajib diisi di server/.env')
  }
  const files = await listFiles(process.env.DRIVE_FOLDER_ID)
  console.log(`Ditemukan ${files.length} item di folder Drive`)
  if (files.length === 0) {
    throw new Error('Folder kosong atau belum di-share ke email service account')
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'drive-'))
  const store = await ai.fileSearchStores.create({
    config: { displayName: 'dashboard-docs' },
  })

  let indexed = 0
  for (const file of files) {
    try {
      const local = await download(file, dir)
      if (!local) { console.log('lewati  ', file.name, `(${file.mimeType})`); continue }
      let op = await ai.fileSearchStores.uploadToFileSearchStore({
        file: local,
        fileSearchStoreName: store.name,
        config: { displayName: file.name, mimeType: mimeFor(local, file.mimeType) },
      })
      while (!op.done) {
        await new Promise((r) => setTimeout(r, 5000))
        op = await ai.operations.get({ operation: op })
      }
      indexed++
      console.log('terindeks', file.name)
    } catch (err) {
      console.error('gagal   ', file.name, '-', err.message)
    }
  }
  fs.rmSync(dir, { recursive: true, force: true })

  console.log(`\nSelesai: ${indexed}/${files.length} file terindeks.`)
  console.log('Tambahkan baris ini ke server/.env:')
  console.log(`FILE_SEARCH_STORE=${store.name}`)
}

main().catch((e) => { console.error(e.message); process.exit(1) })
