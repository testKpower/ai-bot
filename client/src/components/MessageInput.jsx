import { useState } from 'react'

export default function MessageInput({ onSend }) {
  const [value, setValue] = useState('')

  const submit = (e) => {
    e.preventDefault()
    const text = value.trim()
    if (!text) return
    onSend(text)
    setValue('')
  }

  return (
    <form className="composer" onSubmit={submit}>
      <input
        type="text"
        placeholder="Ketik pesan..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" disabled={!value.trim()}>
        Kirim
      </button>
    </form>
  )
}
