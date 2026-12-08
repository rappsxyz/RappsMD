# Rappsxyz Digital Universe

Website personal all-in-one untuk profil, portfolio, tools, kalender, dashboard, direktori API, dan komunitas chat + YouTube watch party.

## Tech stack
- HTML5, CSS3, Vanilla JavaScript
- Lucide icons
- Browser Local Storage untuk agenda dan task pribadi
- Cloudflare Worker API + private GitHub JSON repository untuk Community
- YouTube IFrame Player API untuk video watch party

## Struktur project
```
RappsMD/
├── index.html
├── tools.html
├── calendar.html
├── dashboard.html
├── api.html
├── community.html
├── supabase-schema.sql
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
│       └── supabase-config.js
└── README.md
```

## Menjalankan secara lokal
1. Clone repository:
   ```bash
   git clone https://github.com/rappsxyz/RappsMD.git
   cd RappsMD
   ```
2. Jalankan static server (direkomendasikan):
   ```bash
   python -m http.server 8000
   ```
3. Buka `http://localhost:8000`.

## Halaman & fitur
- **Home:** profil, project, layanan, dan kontak.
- **Tools:** kalkulator, penghitung teks, konversi huruf, dan Testimoni Maker.
- **Calendar:** kalender dan agenda lokal.
- **Dashboard:** task manager lokal.
- **API:** direktori kategori tanpa endpoint palsu.
- **Community:** register/login, profil user, public chat, public/private rooms, undangan private room, online presence, dan YouTube watch party dengan sinkronisasi kontrol host.

## Menyiapkan Community
Community membutuhkan project Cloudflare Worker sendiri. Ikuti panduan lengkap di [SUPABASE_SETUP.md](SUPABASE_SETUP.md).

Ringkasnya:
1. Buat project Supabase.
2. Jalankan `supabase-schema.sql` melalui SQL Editor.
3. Isi Worker API URL di `assets/js/supabase-config.js`.
4. Atur Site URL dan Redirect URLs di Supabase Auth sesuai alamat GitHub Pages.
5. Setelah akun pertama dibuat, jadikan akun pemilik sebagai admin melalui SQL sesuai panduan.

**Jangan pernah memasukkan service_role key, database password, atau secret server ke file frontend.** Browser hanya menggunakan anon/publishable key dengan RLS aktif.

## Database & privasi
- Password ditangani Supabase Auth, bukan disimpan di tabel profil.
- Worker memvalidasi sesi dan akses room sebelum membaca/menulis JSON.
- Pesan hanya dapat dibaca dan dikirim oleh anggota room.
- Hanya host/pemilik room yang dapat mengubah status pemutaran nobar.
- Agenda dan task personal tetap disimpan di localStorage perangkat.
- Video YouTube diputar melalui YouTube IFrame Player; ketersediaan embed mengikuti aturan YouTube.

## Deploy ke GitHub Pages
1. Repository → **Settings → Pages**.
2. Pilih **Deploy from a branch**.
3. Branch `main`, folder `/ (root)`, lalu **Save**.
4. Tunggu deployment selesai. Gunakan URL yang ditampilkan GitHub Pages.
5. Masukkan URL tersebut sebagai Site URL dan Redirect URL di Supabase Auth.

## Catatan
File website dan SQL sudah ada di repository, tetapi koneksi database belum aktif sampai project Supabase milik pengelola dikonfigurasi. Tidak ada kredensial Supabase yang ditanamkan ke repository.
