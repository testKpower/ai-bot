# Panduan: Deploy backend ke VPS (NEX.NET.ID)

Tujuan: program `server/` berjalan 24 jam di VPS dengan alamat HTTPS publik,
misalnya `https://bot.domainmu.com`. Alamat itu dipakai di `VITE_API_URL`
(halaman chat di GitHub Pages) dan `data-api` (widget di dashboard).

```
Browser ──HTTPS──> Nginx (VPS, port 443) ──> Node server/ (port 3001) ──> Gemini
```

Asumsi: VPS memakai **Ubuntu 22.04/24.04**, kamu punya akses root atau sudo
lewat SSH, dan punya **domain** yang bisa diatur DNS-nya. HTTPS wajib, karena
halaman HTTPS tidak boleh memanggil backend `http://`.

Perintah di bawah dijalankan **di VPS**, kecuali disebut lain.

---

## 1. Pesan VPS dan masuk lewat SSH

1. Pesan paket VPS di portal NEX. Paket terkecil sudah cukup (1 vCPU, 1 GB RAM).
2. Pilih OS Ubuntu LTS. Catat **IP publik** dan password root dari email NEX.
3. Dari Mac-mu:
   ```
   ssh root@IP_VPS
   ```

## 2. Buat user biasa (jangan jalankan app sebagai root)

```bash
adduser botapp
usermod -aG sudo botapp
```

Keluar, lalu masuk lagi sebagai user itu: `ssh botapp@IP_VPS`.

## 3. Firewall

```bash
sudo apt update && sudo apt upgrade -y
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

Port 3001 sengaja tidak dibuka. Hanya Nginx yang boleh mengaksesnya.

## 4. Install Node.js, Nginx, Git

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs nginx git
node -v   # harus v20.x
```

## 5. Ambil kode

```bash
cd ~
git clone https://github.com/testKpower/ai-bot.git
cd ai-bot/server
npm ci --omit=dev
```

Kalau repo berstatus private, clone akan meminta login. Gunakan Personal Access
Token (scope `repo`) sebagai password, atau jadikan repo public.

## 6. Isi konfigurasi (`.env`)

```bash
nano .env
```

Isi (ganti nilainya, jangan pakai tanda kutip):

```
GEMINI_API_KEY=isi_key_baru
GEMINI_MODEL=gemini-3.5-flash-lite
FILE_SEARCH_STORE=fileSearchStores/isi_id_store
ALLOWED_ORIGIN=https://testkpower.github.io
PORT=3001
```

- Gunakan API key Gemini **baru**. Key lama sempat tampil di chat.
- `ALLOWED_ORIGIN` boleh lebih dari satu, dipisah koma. Tambahkan domain dashboard,
  misalnya `https://testkpower.github.io,https://dashboard.perusahaan.com`.
- Tidak perlu `DRIVE_FOLDER_ID` dan `service-account.json` di VPS. Sinkronisasi
  Drive (`npm run sync`) cukup dijalankan di komputermu. Ia menghasilkan
  `FILE_SEARCH_STORE` yang lalu kamu salin ke VPS.

Batasi akses file:

```bash
chmod 600 .env
```

## 7. Jalankan dengan pm2 (otomatis hidup lagi setelah reboot)

```bash
sudo npm i -g pm2
pm2 start index.js --name ai-bot
pm2 save
pm2 startup        # jalankan perintah sudo yang dicetak, lalu: pm2 save
```

Tes lokal di VPS: `curl localhost:3001/api/health` harus menjawab `{"ok":true}`.

## 8. Arahkan domain ke VPS

Di pengelola DNS domainmu, buat record:

| Tipe | Nama | Isi |
| --- | --- | --- |
| A | `bot` | IP publik VPS |

Hasilnya `bot.domainmu.com`. Tunggu beberapa menit sampai aktif. Cek di Mac:
`ping bot.domainmu.com` harus menampilkan IP VPS.

## 9. Nginx sebagai reverse proxy

```bash
sudo nano /etc/nginx/sites-available/ai-bot
```

Isi:

```nginx
server {
    listen 80;
    server_name bot.domainmu.com;

    client_max_body_size 1m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

Aktifkan:

```bash
sudo ln -s /etc/nginx/sites-available/ai-bot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 10. HTTPS gratis (Let's Encrypt)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d bot.domainmu.com
```

Pilih opsi redirect HTTP ke HTTPS. Tes dari Mac:

```
curl https://bot.domainmu.com/api/health
```

Harus menjawab `{"ok":true}`.

## 11. Sambungkan ke halaman chat dan widget

1. Di GitHub: repo `ai-bot` → Settings → Secrets and variables → Actions →
   tab **Variables** → New repository variable.
   - Name: `VITE_API_URL`
   - Value: `https://bot.domainmu.com` (tanpa `/` di akhir dan tanpa `/api/chat`)
2. Actions → "Deploy to GitHub Pages" → **Run workflow**.
3. Widget di dashboard:
   ```html
   <script src="https://testkpower.github.io/ai-bot/widget.js"
           data-api="https://bot.domainmu.com" defer></script>
   ```

## 12. Update kode atau dokumen di kemudian hari

Kode berubah:

```bash
cd ~/ai-bot && git pull
cd server && npm ci --omit=dev
pm2 restart ai-bot
```

Dokumen Drive berubah: jalankan `npm run sync` **di Mac**, salin
`FILE_SEARCH_STORE` baru ke `.env` di VPS, lalu `pm2 restart ai-bot`.
Hapus store lama agar kuota 1 GB tidak penuh.

## Troubleshooting

| Gejala | Penyebab umum |
| --- | --- |
| `curl localhost:3001/api/health` gagal | App mati. Lihat `pm2 logs ai-bot`. |
| 502 Bad Gateway dari Nginx | App tidak jalan di port 3001. Cek `pm2 status`. |
| Certbot gagal | DNS belum mengarah ke VPS, atau port 80/443 diblokir firewall. |
| Widget: "Failed to fetch" | Domain dashboard belum ada di `ALLOWED_ORIGIN`, atau backend masih `http://`. Buka konsol browser (F12). |
| "Dokumen belum diindeks" | `FILE_SEARCH_STORE` belum diisi. |

## Keamanan

- Login SSH sebaiknya dengan key, bukan password. Setelah key terpasang, set
  `PasswordAuthentication no` di `/etc/ssh/sshd_config`.
- Server belum memeriksa token. Siapa pun yang tahu alamat backend bisa bertanya
  ke bot dan membaca isi dokumen. Pasang autentikasi sebelum alamatnya dipublikasikan.
- Jangan commit `.env`. File itu hanya ada di VPS dan komputermu.
- Batas rate limit (20 request per menit per IP) sudah aktif di `server/index.js`.
