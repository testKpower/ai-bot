import { useEffect, useRef } from 'react'

// Ubah **teks** menjadi huruf tebal. Dirender sebagai elemen React, bukan HTML mentah, jadi aman.
function renderText(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part
  )
}

export default function ChatWindow({ messages, loading }) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  return (
    <section className="chat">
      {messages.map((m) => (
        <div key={m.id} className={`message ${m.role}`}>
          <div className="avatar">{m.role === 'user' ? 'K' : 'AI'}</div>
          <div className="bubble">{renderText(m.text)}</div>
        </div>
      ))}
      {loading && (
        <div className="message assistant">
          <div className="avatar">AI</div>
          <div className="bubble typing">Mengetik...</div>
        </div>
      )}
      <div ref={endRef} />
    </section>
  )
}
