import { useEffect, useRef } from 'react'

export default function ChatWindow({ messages }) {
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  if (messages.length === 0) {
    return (
      <section className="chat empty">
        <p>Mulai percakapan baru dengan mengetik pesan di bawah.</p>
      </section>
    )
  }

  return (
    <section className="chat">
      {messages.map((m) => (
        <div key={m.id} className={`message ${m.role}`}>
          <div className="avatar">{m.role === 'user' ? 'K' : 'AI'}</div>
          <div className="bubble">{m.text}</div>
        </div>
      ))}
      <div ref={endRef} />
    </section>
  )
}
