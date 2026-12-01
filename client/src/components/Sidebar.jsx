export default function Sidebar({ chats, activeId, open, onSelect, onNew }) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <button className="new-chat" onClick={onNew}>
        + Chat baru
      </button>
      <ul className="chat-list">
        {chats.map((c) => (
          <li key={c.id}>
            <button
              className={`chat-item ${c.id === activeId ? 'active' : ''}`}
              onClick={() => onSelect(c.id)}
            >
              {c.title}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
