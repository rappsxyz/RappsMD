# Rappsxyz Digital Universe

Website personal all-in-one untuk profil, portfolio, tools, kalender, dashboard, direktori API, dan komunitas chat + YouTube watch party.

## Tech stack
- HTML5, CSS3, Vanilla JavaScript
- Lucide icons
- Browser Local Storage untuk agenda dan task pribadi
- Cloudflare Worker API + private GitHub JSON repository untuk Community
- YouTube IFrame Player API untuk watch party

## Struktur project
```
RappsMD/
├── index.html
├── tools.html
├── calendar.html
├── dashboard.html
├── api.html
├── community.html
├── cloudflare-worker/
│   ├── wrangler.toml
│   └── src/index.js
├── WORKER_SETUP.md
├── assets/
│   ├── css/
│   │   ├── style.css
│   │   └── community.css
│   └── js/
│       ├── app.js
│       ├── tools.js
│       ├── calendar.js
│       ├── dashboard.js
│       ├── community.js
│       └── api-config.js
└── README.md
```

## Menjalankan secara lokal
1. Clone repository: `git clone https://github.com/rappsxyz/RappsMD.git`
2. Jalankan static server: `python -m http.server 8000`
3. Buka `http://localhost:8000`.

## Fitur
- Home, portfolio, tools, calendar, dan dashboard.
- Community: register/login memakai username + password (tanpa email), profil, chat polling, public/private rooms, invite code, dan YouTube watch party.
- Data testing disimpan sebagai file JSON di folder `database/` dalam repository public `RappsMD`, melalui Cloudflare Worker.

## Setup Community
Ikuti [WORKER_SETUP.md](WORKER_SETUP.md). Website dan database testing berada dalam satu repository public `RappsMD`. **Jangan simpan data pribadi atau password yang dipakai di akun lain**, karena isi folder database dapat dibaca siapa saja.

**Jangan pernah memasukkan GitHub token atau APP_SECRET ke frontend.** Simpan keduanya sebagai Cloudflare Worker secrets. Password disimpan sebagai salted PBKDF2 hash, tetapi hash tersebut tetap dapat dilihat publik; gunakan kredensial dummy untuk testing.

## Batasan
GitHub JSON membuat commit untuk setiap perubahan. Sistem ini cocok untuk komunitas kecil dan prototipe, bukan chat bertrafik tinggi. Chat dan watch party menggunakan polling, bukan WebSocket realtime. Tambahkan rate limiting, anti-spam, dan moderasi sebelum membuka ke komunitas besar.

## GitHub Pages
Aktifkan melalui repository Settings → Pages → Deploy from a branch → `main` → `/(root)`.
