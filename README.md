# Rappsxyz Digital Universe

Website personal all-in-one untuk profil, portfolio, tools, kalender, dashboard lokal, direktori API, dan informasi kolaborasi.

## Tech stack
- HTML5
- CSS3 (responsive layout, dark-first theme, reduced-motion support)
- Vanilla JavaScript
- Lucide icons (CDN)
- Browser Local Storage untuk agenda, task, dan preferensi tema

## Struktur project
```
RappsMD/
├── index.html
├── tools.html
├── calendar.html
├── dashboard.html
├── api.html
├── assets/
│   ├── css/style.css
│   └── js/
│       ├── app.js
│       ├── tools.js
│       ├── calendar.js
│       └── dashboard.js
└── README.md
```

## Menjalankan secara lokal
1. Clone repository:
   ```bash
   git clone https://github.com/rappsxyz/RappsMD.git
   cd RappsMD
   ```
2. Buka `index.html` di browser, atau jalankan static server:
   ```bash
   python -m http.server 8000
   ```
3. Kunjungi `http://localhost:8000`.

Tidak membutuhkan Node.js, build step, database, atau API key.

## Halaman & fitur
- **Home:** profil singkat, project, layanan, tautan kontak.
- **Tools:** kalkulator ekspresi matematika sederhana, penghitung karakter/kata/baris, konversi huruf, dan tautan Testimoni Maker.
- **Calendar:** navigasi bulan, pilih tanggal, tambah/hapus agenda.
- **Dashboard:** task list, status selesai, ringkasan, dan hapus task selesai.
- **API:** direktori kategori. Tidak menampilkan endpoint palsu; API publik ditambahkan setelah tersedia dan diuji.
- **Theme:** tombol tema gelap/terang, preferensi tersimpan di browser.

## Penyimpanan & privasi
Agenda, task, dan preferensi tema disimpan di `localStorage` pada browser/perangkat yang digunakan. Data tidak tersinkronisasi antarperangkat dan tidak dikirim ke server. Menghapus data situs/browser dapat menghapus data lokal tersebut.

Form kontak belum terhubung ke backend. Gunakan tautan Telegram pada halaman utama untuk menghubungi pemilik situs.

## Deploy ke GitHub Pages
1. Buka repository **Settings → Pages**.
2. Pada **Build and deployment**, pilih **Deploy from a branch**.
3. Pilih branch `main` dan folder `/ (root)`, lalu Save.
4. Tunggu proses deployment selesai. URL Pages akan ditampilkan di halaman Settings → Pages.

## Kustomisasi
- Warna, layout, komponen, dan breakpoint: `assets/css/style.css`.
- Navigasi, tema, animasi reveal, dan clipboard: `assets/js/app.js`.
- Fitur masing-masing halaman berada pada file JavaScript terpisah.
- Edit konten dan tautan langsung di file HTML terkait.

## Catatan
Website ini merupakan static site. Login sungguhan, sinkronisasi cloud, pengiriman form ke server, dan API backend memerlukan layanan server terpisah.
