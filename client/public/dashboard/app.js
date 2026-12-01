// Data dummy. Ganti dengan fetch ke API backend pada tahap 2.
const data = {
  total: 12480, users: 1342, avgTime: 1.8, rate: 96.4,
  days: [
    ['Sen', 1450], ['Sel', 1820], ['Rab', 1630], ['Kam', 2100],
    ['Jum', 2350], ['Sab', 1280], ['Min', 1850],
  ],
  topics: [['Pemrograman', 38], ['Tulisan & email', 26], ['Pelajaran', 19], ['Bisnis', 11], ['Lainnya', 6]],
  convs: [
    ['Andi', 'Jelaskan perbedaan let dan const', '2 menit lalu', 'ok'],
    ['Siti', 'Buatkan email penawaran untuk klien', '8 menit lalu', 'ok'],
    ['Budi', 'Kenapa API saya error 500?', '15 menit lalu', 'wait'],
    ['Dewi', 'Ringkas artikel ini menjadi 3 poin', '32 menit lalu', 'ok'],
    ['Rizal', 'Terjemahkan ke bahasa Inggris', '1 jam lalu', 'fail'],
  ],
};
const label = { ok: 'Selesai', fail: 'Gagal', wait: 'Menunggu' };

// Hitung naik angka untuk kartu ringkasan
function countUp(id, target, fmt) {
  const el = document.getElementById(id);
  const start = performance.now(), dur = 900;
  (function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = fmt(target * p);
    if (p < 1) requestAnimationFrame(tick);
  })(start);
}
countUp('kTotal', data.total, (v) => Math.round(v).toLocaleString('id-ID'));
countUp('kUsers', data.users, (v) => Math.round(v).toLocaleString('id-ID'));
countUp('kTime', data.avgTime, (v) => v.toFixed(1) + ' dtk');
countUp('kRate', data.rate, (v) => v.toFixed(1) + '%');

// Grafik garis SVG
function drawLine() {
  const W = 600, H = 220, pad = { l: 40, r: 16, t: 16, b: 28 };
  const max = Math.ceil(Math.max(...data.days.map((d) => d[1])) / 500) * 500;
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (data.days.length - 1);
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  let grid = '';
  for (let g = 0; g <= 4; g++) {
    const v = (max / 4) * g, yy = y(v);
    grid += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="#262b36"/>` +
            `<text x="${pad.l - 6}" y="${yy + 4}" text-anchor="end">${v}</text>`;
  }
  const pts = data.days.map((d, i) => `${x(i)},${y(d[1])}`).join(' ');
  const area = `${x(0)},${H - pad.b} ${pts} ${x(data.days.length - 1)},${H - pad.b}`;
  const dots = data.days.map((d, i) =>
    `<circle cx="${x(i)}" cy="${y(d[1])}" r="4" fill="#6366f1"><title>${d[0]}: ${d[1]} pesan</title></circle>` +
    `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${d[0]}</text>`).join('');
  document.getElementById('lineChart').innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${grid}` +
    `<polygon points="${area}" fill="#6366f122"/>` +
    `<polyline points="${pts}" fill="none" stroke="#6366f1" stroke-width="2.5"/>${dots}</svg>`;
}
drawLine();

// Topik populer
document.getElementById('topics').innerHTML = data.topics.map(([n, p]) =>
  `<div class="topic"><div><span>${n}</span><span>${p}%</span></div>` +
  `<div class="bar"><b style="width:${p}%"></b></div></div>`).join('');

// Tabel percakapan (textContent agar aman dari injeksi HTML)
const tbody = document.getElementById('rows');
data.convs.forEach(([user, msg, time, st]) => {
  const tr = document.createElement('tr');
  [[user], [msg, 'msg'], [time]].forEach(([t, cls]) => {
    const td = document.createElement('td');
    td.textContent = t;
    if (cls) td.className = cls;
    tr.appendChild(td);
  });
  const td = document.createElement('td');
  const b = document.createElement('span');
  b.className = 'badge ' + st;
  b.textContent = label[st];
  td.appendChild(b);
  tr.appendChild(td);
  tbody.appendChild(tr);
});

// Menu mobile
document.getElementById('menuBtn').addEventListener('click', () =>
  document.getElementById('sidebar').classList.toggle('open'));
