// Backend AI Bot di Cloudflare Workers.
// Endpoint sama seperti server/: GET /api/health, POST /api/chat { message } -> { reply }
import { SYSTEM_PROMPT } from '../../server/systemPrompt.js'

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models'
const MAX_BODY = 50_000
const MAX_QUESTION = 2000

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!origin || !allowed.includes(origin)) return null
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '3600',
    Vary: 'Origin',
  }
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(cors || {}) },
  })
}

async function askGemini(env, question) {
  const res = await fetch(`${GEMINI_URL}/${env.GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: question }] }],
      tools: [{ file_search: { file_search_store_names: [env.FILE_SEARCH_STORE] } }],
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    // Detail error hanya ke log Worker, tidak dikirim ke pengguna
    console.error('Gemini error', res.status, JSON.stringify(data).slice(0, 500))
    throw new Error('Gemini error')
  }
  const candidate = data.candidates?.[0]
  const parts = candidate?.content?.parts || []
  return {
    text: parts.map((p) => p.text || '').join('').trim(),
    // Jumlah potongan dokumen yang dipakai. 0 berarti model tidak membuka dokumen.
    chunks: candidate?.groundingMetadata?.groundingChunks?.length || 0,
  }
}

const REFUSAL = 'Maaf, informasi ini belum tersedia'

// Model kadang menolak tanpa mencari di dokumen. Kalau itu terjadi, coba sekali lagi.
async function answer(env, question) {
  const first = await askGemini(env, question)
  if (!first.text.startsWith(REFUSAL) || first.chunks > 0) return first.text
  const second = await askGemini(env, question)
  return second.text || first.text
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')
    const cors = corsHeaders(origin, env)

    if (request.method === 'OPTIONS') {
      return cors ? new Response(null, { status: 204, headers: cors }) : new Response(null, { status: 403 })
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return json({ ok: true }, 200, cors)
    }

    if (url.pathname !== '/api/chat' || request.method !== 'POST') {
      return json({ error: 'Not found' }, 404, cors)
    }

    // Tolak panggilan dari halaman yang tidak diizinkan
    if (!cors) return json({ error: 'Origin tidak diizinkan' }, 403)

    if (!env.GEMINI_API_KEY || !env.FILE_SEARCH_STORE) {
      return json({ error: 'Server belum dikonfigurasi' }, 503, cors)
    }

    const len = Number(request.headers.get('Content-Length') || 0)
    if (len > MAX_BODY) return json({ error: 'Pesan terlalu besar' }, 413, cors)

    let body
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Format request salah' }, 400, cors)
    }
    const question = String(body?.message ?? '').trim().slice(0, MAX_QUESTION)
    if (!question) return json({ error: 'message wajib diisi' }, 400, cors)

    try {
      const reply = await answer(env, question)
      return json({ reply: reply || '(tidak ada jawaban)', sources: [] }, 200, cors)
    } catch {
      return json({ error: 'Gagal memanggil AI' }, 502, cors)
    }
  },
}
