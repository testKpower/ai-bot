/*!
 * AI Bot Widget - satu file, tanpa dependensi.
 * Pasang di <head> halaman dashboard:
 *   <script src="https://testkpower.github.io/ai-bot/widget.js"
 *           data-api="https://URL-BACKEND-KAMU" defer></script>
 *
 * Opsi (atribut data-* pada tag script):
 *   data-api       URL backend (wajib), contoh https://bot.example.com
 *   data-title     Judul panel            (default "AI Bot")
 *   data-color     Warna utama            (default "#6366f1")
 *   data-position  "right" atau "left"    (default "right")
 *   data-welcome   Pesan pembuka
 *   data-token     Token auth opsional, dikirim sebagai header Authorization: Bearer
 *
 * API JavaScript: window.AIBotWidget.open() / .close() / .toggle() / .reset()
 */
(function () {
  if (window.AIBotWidget) return

  var script = document.currentScript
  var cfg = {
    api: ((script && script.dataset.api) || '').replace(/\/+$/, ''),
    title: (script && script.dataset.title) || 'AI Bot',
    color: /^#[0-9a-f]{3,8}$/i.test((script && script.dataset.color) || '')
      ? script.dataset.color
      : '#6366f1',
    position: script && script.dataset.position === 'left' ? 'left' : 'right',
    welcome:
      (script && script.dataset.welcome) ||
      'Halo! Silakan tanyakan sesuatu tentang dokumen kami.',
    token: (script && script.dataset.token) || '',
  }

  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.fab{position:fixed;bottom:20px;' + cfg.position + ':20px;width:56px;height:56px;border-radius:50%;border:0;background:' + cfg.color + ';color:#fff;font-size:26px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.3);z-index:2147483000}',
    '.fab:hover{filter:brightness(1.1)}',
    '.panel{position:fixed;bottom:88px;' + cfg.position + ':20px;width:360px;max-width:calc(100vw - 24px);height:520px;max-height:calc(100vh - 110px);background:#fff;color:#1f2430;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;z-index:2147483000}',
    '.panel.open{display:flex}',
    '.head{background:' + cfg.color + ';color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;font-weight:600}',
    '.head button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer;line-height:1}',
    '.head .acts{display:flex;gap:12px;align-items:center}',
    '.head .acts button:first-child{font-size:16px;opacity:.85}',
    '.head .acts button:hover{opacity:1}',
    '.msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:#f5f6fa}',
    '.m{max-width:85%;padding:9px 13px;border-radius:12px;font-size:14px;line-height:1.5;white-space:pre-wrap;word-wrap:break-word}',
    '.m.bot{background:#fff;border:1px solid #e3e6ee;align-self:flex-start}',
    '.m.user{background:' + cfg.color + ';color:#fff;align-self:flex-end}',
    '.m.err{background:#fdecec;border:1px solid #f5c2c2;color:#a12626;align-self:flex-start}',
    '.src{display:block;margin-top:6px;font-size:12px;opacity:.7}',
    '.typing{color:#8b92a5;font-style:italic}',
    'form{display:flex;gap:8px;padding:10px;border-top:1px solid #e3e6ee;background:#fff}',
    'input{flex:1;border:1px solid #d5d9e4;border-radius:10px;padding:10px 12px;font-size:14px;outline:none;color:#1f2430;background:#fff}',
    'input:focus{border-color:' + cfg.color + '}',
    'form button{background:' + cfg.color + ';color:#fff;border:0;border-radius:10px;padding:0 16px;font-size:14px;cursor:pointer}',
    'form button:disabled{opacity:.5;cursor:not-allowed}',
  ].join('')

  function el(tag, cls, text) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text // textContent: aman dari injeksi HTML
    return e
  }

  function mount() {
    var host = document.createElement('div')
    host.id = 'ai-bot-widget'
    var root = host.attachShadow({ mode: 'open' }) // style terisolasi dari dashboard
    var style = document.createElement('style')
    style.textContent = CSS
    root.appendChild(style)

    var fab = el('button', 'fab', '💬')
    fab.setAttribute('aria-label', 'Buka chat')

    var panel = el('div', 'panel')
    var head = el('div', 'head')
    head.appendChild(el('span', '', cfg.title))
    var acts = el('div', 'acts')
    var resetBtn = el('button', '', '🗑')
    resetBtn.setAttribute('aria-label', 'Hapus chat')
    resetBtn.title = 'Hapus chat'
    var closeBtn = el('button', '', '×')
    closeBtn.setAttribute('aria-label', 'Tutup chat')
    acts.appendChild(resetBtn)
    acts.appendChild(closeBtn)
    head.appendChild(acts)

    var msgs = el('div', 'msgs')
    var form = document.createElement('form')
    var input = document.createElement('input')
    input.type = 'text'
    input.placeholder = 'Ketik pesan...'
    input.maxLength = 2000
    var send = el('button', '', 'Kirim')
    send.type = 'submit'
    form.appendChild(input)
    form.appendChild(send)

    panel.appendChild(head)
    panel.appendChild(msgs)
    panel.appendChild(form)
    root.appendChild(panel)
    root.appendChild(fab)
    document.body.appendChild(host)

    // Ubah **teks** menjadi <strong>, sisanya tetap teks biasa (aman dari injeksi HTML)
    function fill(node, text) {
      text.split(/(\*\*[^*]+\*\*)/g).forEach(function (part) {
        if (part.length > 4 && part.slice(0, 2) === '**' && part.slice(-2) === '**') {
          node.appendChild(el('strong', '', part.slice(2, -2)))
        } else if (part) {
          node.appendChild(document.createTextNode(part))
        }
      })
    }

    function add(text, cls) {
      var m = el('div', 'm ' + cls)
      fill(m, text)
      msgs.appendChild(m)
      msgs.scrollTop = msgs.scrollHeight
      return m
    }

    function setOpen(v) {
      panel.classList.toggle('open', v)
      if (v) input.focus()
    }

    // Naik setiap reset, supaya balasan lama dari request yang masih berjalan diabaikan
    var session = 0

    function reset(ask) {
      if (ask && msgs.children.length > 1 && !window.confirm('Hapus seluruh percakapan?')) return
      session++
      msgs.textContent = ''
      send.disabled = false
      add(cfg.welcome, 'bot')
    }

    add(cfg.welcome, 'bot')
    resetBtn.addEventListener('click', function () { reset(true) })

    fab.addEventListener('click', function () { setOpen(!panel.classList.contains('open')) })
    closeBtn.addEventListener('click', function () { setOpen(false) })

    form.addEventListener('submit', function (e) {
      e.preventDefault()
      var text = input.value.trim()
      if (!text) return
      input.value = ''
      var mySession = session
      add(text, 'user')
      var typing = add('Mengetik...', 'bot typing')
      send.disabled = true

      var headers = { 'Content-Type': 'application/json' }
      if (cfg.token) headers.Authorization = 'Bearer ' + cfg.token

      fetch(cfg.api + '/api/chat', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ message: text }),
      })
        .then(function (r) {
          return r.json().then(
            function (d) {
              if (!r.ok) throw new Error(d.error || 'Request gagal')
              return d
            },
            function () {
              throw new Error('Server tidak merespons dengan benar (HTTP ' + r.status + ')')
            }
          )
        })
        .then(function (d) {
          if (mySession !== session) return
          typing.remove()
          add(d.reply || '(tidak ada jawaban)', 'bot')
        })
        .catch(function (err) {
          if (mySession !== session) return
          typing.remove()
          add('Maaf, terjadi kesalahan: ' + err.message, 'err')
        })
        .then(function () { if (mySession === session) send.disabled = false })
    })

    window.AIBotWidget = {
      open: function () { setOpen(true) },
      close: function () { setOpen(false) },
      toggle: function () { setOpen(!panel.classList.contains('open')) },
      reset: function () { reset(false) },
    }
  }

  if (!cfg.api) console.warn('[AIBotWidget] atribut data-api belum diisi')

  // Skrip di <head> jalan sebelum <body> ada, jadi tunggu DOM siap
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)
})()
