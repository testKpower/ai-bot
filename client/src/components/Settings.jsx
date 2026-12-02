import { useState } from 'react'

export default function Settings({ initial, onSave, onClose }) {
  const [apiKey, setApiKey] = useState(initial.apiKey)
  const [store, setStore] = useState(initial.store)

  const submit = (e) => {
    e.preventDefault()
    onSave({ apiKey: apiKey.trim(), store: store.trim() })
  }

  return (
    <form className="settings" onSubmit={submit}>
      <p className="settings-note">
        Mode uji coba: bot memanggil Gemini langsung dari browser ini. Key hanya disimpan di
        browser kamu dan tidak dikirim ke tempat lain selain Google.
      </p>
      <label>
        Gemini API key
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="Tempel API key dari Google AI Studio"
          autoComplete="off"
        />
      </label>
      <label>
        File Search store
        <input
          type="text"
          value={store}
          onChange={(e) => setStore(e.target.value)}
          placeholder="fileSearchStores/..."
          autoComplete="off"
        />
      </label>
      <div className="settings-actions">
        <button type="button" className="ghost" onClick={() => onSave({ apiKey: '', store })}>
          Hapus key
        </button>
        {onClose && (
          <button type="button" className="ghost" onClick={onClose}>
            Batal
          </button>
        )}
        <button type="submit" disabled={!apiKey.trim() || !store.trim()}>
          Simpan
        </button>
      </div>
    </form>
  )
}
