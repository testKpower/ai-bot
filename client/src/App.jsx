import { useRef, useState } from 'react'
import ChatWindow from './components/ChatWindow.jsx'
import MessageInput from './components/MessageInput.jsx'
import Settings from './components/Settings.jsx'
import { askGeminiDirect } from './gemini.js'

// Kosong = panggil /api di alamat yang sama (mode satu server).
// Isi saat frontend di-host terpisah dari backend.
const API_URL = import.meta.env.VITE_API_URL || ''

// Mode uji coba tanpa backend (untuk GitHub Pages): Gemini dipanggil langsung dari browser.
// Kalau VITE_API_URL diisi (misalnya URL Cloudflare Worker), backend selalu dipakai.
const DIRECT = import.meta.env.VITE_DIRECT_GEMINI === 'true' && !API_URL
const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-3.5-flash-lite'
const DEFAULT_STORE = import.meta.env.VITE_FILE_SEARCH_STORE || ''
const STORAGE_KEY = 'ai-bot-direct-config'

const loadConfig = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    return { apiKey: saved.apiKey || '', store: saved.store || DEFAULT_STORE }
  } catch {
    return { apiKey: '', store: DEFAULT_STORE }
  }
}

const welcome = () => [
  { id: 1, role: 'assistant', text: 'Halo! Silakan tanyakan sesuatu tentang dokumen kami.' },
]

async function askServer(text) {
  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text }),
  })
  let data
  try {
    data = await res.json()
  } catch {
    throw new Error(`Server tidak merespons dengan benar (HTTP ${res.status})`)
  }
  if (!res.ok) throw new Error(data.error || 'Request gagal')
  return data.reply
}

export default function App() {
  const [messages, setMessages] = useState(welcome)
  const [loading, setLoading] = useState(false)
  const [config, setConfig] = useState(loadConfig)
  const [showSettings, setShowSettings] = useState(DIRECT && !loadConfig().apiKey)
  // Naik setiap reset, supaya balasan lama dari request yang masih berjalan diabaikan
  const session = useRef(0)

  const handleSend = async (text) => {
    if (DIRECT && (!config.apiKey || !config.store)) {
      setShowSettings(true)
      return
    }
    const current = session.current
    const id = Date.now()
    setMessages((prev) => [...prev, { id, role: 'user', text }])
    setLoading(true)
    let reply
    try {
      reply = DIRECT
        ? await askGeminiDirect({
            apiKey: config.apiKey,
            store: config.store,
            model: MODEL,
            systemPrompt: __SYSTEM_PROMPT__,
            question: text,
          })
        : await askServer(text)
    } catch (err) {
      reply = `Maaf, terjadi kesalahan: ${err.message}`
    }
    if (current !== session.current) return // chat sudah direset
    setMessages((prev) => [...prev, { id: id + 1, role: 'assistant', text: reply }])
    setLoading(false)
  }

  const handleReset = () => {
    if (messages.length > 1 && !window.confirm('Hapus seluruh percakapan?')) return
    session.current += 1
    setLoading(false)
    setMessages(welcome())
  }

  const handleSaveConfig = (next) => {
    setConfig(next)
    if (next.apiKey) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
    setShowSettings(!next.apiKey)
  }

  return (
    <div className="app">
      <main className="main">
        <header className="topbar">
          <h1>AI Bot</h1>
          <div className="topbar-actions">
            {DIRECT && (
              <button className="reset-btn" onClick={() => setShowSettings((s) => !s)} title="Pengaturan">
                ⚙ Pengaturan
              </button>
            )}
            <button className="reset-btn" onClick={handleReset} title="Hapus chat">
              🗑 Hapus chat
            </button>
          </div>
        </header>
        {DIRECT && showSettings && (
          <Settings
            initial={config}
            onSave={handleSaveConfig}
            onClose={config.apiKey ? () => setShowSettings(false) : null}
          />
        )}
        <ChatWindow messages={messages} loading={loading} />
        <MessageInput onSend={handleSend} disabled={loading} />
      </main>
    </div>
  )
}
