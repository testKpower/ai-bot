import { useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import ChatWindow from './components/ChatWindow.jsx'
import MessageInput from './components/MessageInput.jsx'

const API_URL = import.meta.env.VITE_API_URL || ''

// Data dummy untuk slicing UI. Akan diganti dengan API Node nanti.
const initialChats = [
  { id: 1, title: 'Belajar React dasar' },
  { id: 2, title: 'Resep nasi goreng' },
  { id: 3, title: 'Ide nama startup' },
]

const initialMessages = [
  { id: 1, role: 'assistant', text: 'Halo! Saya AI Bot. Ada yang bisa saya bantu hari ini?' },
  { id: 2, role: 'user', text: 'Jelaskan apa itu React dalam satu kalimat.' },
  {
    id: 3,
    role: 'assistant',
    text: 'React adalah library JavaScript untuk membangun antarmuka pengguna berbasis komponen.',
  },
]

export default function App() {
  const [chats] = useState(initialChats)
  const [activeId, setActiveId] = useState(1)
  const [messages, setMessages] = useState(initialMessages)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleSend = async (text) => {
    const id = Date.now()
    setMessages((prev) => [...prev, { id, role: 'user', text }])
    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Request gagal')
      const src = data.sources?.length ? `\n\nSumber: ${data.sources.join(', ')}` : ''
      setMessages((prev) => [...prev, { id: id + 1, role: 'assistant', text: data.reply + src }])
    } catch (err) {
      setMessages((prev) => [...prev, { id: id + 1, role: 'assistant', text: `Maaf, terjadi kesalahan: ${err.message}` }])
    }
  }

  return (
    <div className="app">
      <Sidebar
        chats={chats}
        activeId={activeId}
        open={sidebarOpen}
        onSelect={(id) => {
          setActiveId(id)
          setSidebarOpen(false)
        }}
        onNew={() => setMessages([])}
      />
      <main className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setSidebarOpen((o) => !o)} aria-label="Menu">
            ☰
          </button>
          <h1>AI Bot</h1>
        </header>
        <ChatWindow messages={messages} />
        <MessageInput onSend={handleSend} />
      </main>
    </div>
  )
}
