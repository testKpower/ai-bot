import { useRef, useState } from 'react'
import ChatWindow from './components/ChatWindow.jsx'
import MessageInput from './components/MessageInput.jsx'

const API_URL = import.meta.env.VITE_API_URL || ''

const welcome = () => [
  { id: 1, role: 'assistant', text: 'Halo! Silakan tanyakan sesuatu tentang dokumen kami.' },
]

export default function App() {
  const [messages, setMessages] = useState(welcome)
  const [loading, setLoading] = useState(false)
  // Naik setiap reset, supaya balasan lama dari request yang masih berjalan diabaikan
  const session = useRef(0)

  const handleSend = async (text) => {
    const current = session.current
    const id = Date.now()
    setMessages((prev) => [...prev, { id, role: 'user', text }])
    setLoading(true)
    let reply
    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Request gagal')
      const src = data.sources?.length ? `\n\nSumber: ${data.sources.join(', ')}` : ''
      reply = data.reply + src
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

  return (
    <div className="app">
      <main className="main">
        <header className="topbar">
          <h1>AI Bot</h1>
          <button className="reset-btn" onClick={handleReset} title="Hapus chat">
            🗑 Hapus chat
          </button>
        </header>
        <ChatWindow messages={messages} loading={loading} />
        <MessageInput onSend={handleSend} disabled={loading} />
      </main>
    </div>
  )
}
