import { useEffect, useRef } from 'react'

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
          <div className="bubble">{m.text}</div>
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
