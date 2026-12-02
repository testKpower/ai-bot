import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { GoogleGenAI } from '@google/genai'
import { SYSTEM_PROMPT } from './systemPrompt.js'

const { GEMINI_API_KEY, GEMINI_MODEL, FILE_SEARCH_STORE } = process.env
if (!GEMINI_API_KEY || !GEMINI_MODEL) {
  console.error('GEMINI_API_KEY dan GEMINI_MODEL wajib diisi di server/.env')
  process.exit(1)
}
if (!FILE_SEARCH_STORE) {
  console.warn('FILE_SEARCH_STORE belum diisi. Jalankan "npm run sync" dulu.')
}

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
const app = express()
// Di belakang Nginx: percayai 1 proxy agar rate limit membaca IP pengguna asli
app.set('trust proxy', 1)

app.use(express.json({ limit: '50kb' }))
// ALLOWED_ORIGIN bisa berisi beberapa origin, dipisah koma
const origins = (process.env.ALLOWED_ORIGIN || 'http://localhost:5173').split(',')
app.use(cors({ origin: origins }))
app.use('/api', rateLimit({ windowMs: 60_000, limit: 20 }))

app.get('/api/health', (_req, res) => res.json({ ok: true }))

app.post('/api/chat', async (req, res) => {
  const question = String(req.body?.message ?? '').trim().slice(0, 2000)
  if (!question) return res.status(400).json({ error: 'message wajib diisi' })
  if (!FILE_SEARCH_STORE) return res.status(503).json({ error: 'Dokumen belum diindeks' })

  try {
    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: SYSTEM_PROMPT,
      input: question,
      tools: [{ type: 'file_search', file_search_store_names: [FILE_SEARCH_STORE] }],
    })

    let reply = ''
    const sources = new Set()
    for (const step of interaction.steps ?? []) {
      if (step.type !== 'model_output') continue
      for (const block of step.content ?? []) {
        if (block.type !== 'text') continue
        reply += block.text
        for (const a of block.annotations ?? []) {
          if (a.type === 'file_citation' && a.file_name) sources.add(a.file_name)
        }
      }
    }
    res.json({ reply, sources: [...sources] })
  } catch (err) {
    console.error(err)
    res.status(502).json({ error: 'Gagal memanggil AI' })
  }
})

// Sajikan hasil build frontend (client/dist) dari server yang sama, kalau sudah di-build.
// Dengan begitu chat, dashboard, dan widget.js tersedia di satu alamat bersama /api.
const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client/dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  console.log('Frontend disajikan dari', distDir)
}

const port = process.env.PORT || 3001
app.listen(port, () => console.log(`API siap di http://localhost:${port}`))
