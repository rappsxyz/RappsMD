# RappsMD Community — GitHub JSON + Cloudflare Worker

Website frontend tetap berada di repository public `RappsMD` agar GitHub Pages tetap bisa melayani website. Data anggota disimpan di repository GitHub yang terpisah dan private.

## 1. Database repository (sudah dibuat)
Repository `rappsxyz/RappsMD-Database` sudah tersedia, berstatus **Private**, dan memakai branch `main`. Tidak perlu membuat repo lagi.

Jangan menaruh file database user di repository website yang public. Worker akan memakai repo private tersebut untuk menyimpan data.

Worker akan membuat file JSON ini secara otomatis saat pertama kali dipakai:
- `users.json` — email, username, role, dan password hash PBKDF2 bersalt (bukan password asli).
- `rooms.json` — room publik/private, pemilik, dan anggota.
- `messages.json` — riwayat chat.
- `watchparty.json` — ID video YouTube dan status pemutaran.

## 2. Buat token akses terbatas
1. GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens**.
2. Generate token baru.
3. Resource owner pilih akun `rappsxyz`.
4. Repository access pilih **Only select repositories** → `RappsMD-Database`.
5. Repository permissions → **Contents: Read and write**. Tidak perlu izin repo lain.
6. Buat token dan simpan secara pribadi. Jangan kirim token ke chat dan jangan masukkan ke file website.

## 3. Deploy Cloudflare Worker
1. Buka Cloudflare Dashboard → **Workers & Pages** → **Create** → **Create Worker**.
2. Deploy Worker baru, lalu pilih **Edit code**.
3. Ganti isi editor dengan seluruh isi file `cloudflare-worker/src/index.js` dari repository ini.
4. Save and Deploy. Catat URL Worker yang diberikan Cloudflare.

Di pengaturan Worker, buka **Settings → Variables and Secrets** dan tambahkan:

**Variables**
- `DB_OWNER` = `rappsxyz`
- `DB_REPO` = `RappsMD-Database`
- `DB_BRANCH` = `main`
- `ALLOWED_ORIGINS` = `https://rappsxyz.github.io`

**Secrets**
- `GITHUB_TOKEN` = fine-grained token dari langkah 2.
- `APP_SECRET` = string acak pribadi minimal 32 karakter.
- `ADMIN_EMAIL` = email yang akan digunakan untuk akun admin pertama.

Setelah menambah atau mengubah variable/secret, deploy ulang Worker jika dashboard memintanya. Pastikan `ADMIN_EMAIL` benar sebelum akun tersebut register. Email itulah yang akan memperoleh role admin; akun lain otomatis menjadi member.

## 4. Hubungkan website
1. Buka `assets/js/api-config.js` di repository `RappsMD`.
2. Ganti URL contoh `https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev` dengan URL Worker milikmu.
3. Commit perubahan.
4. Buka `https://URL-WORKER-MU/health`. Respons `{"ok":true,"service":"RappsMD API"}` menandakan Worker aktif.
5. Aktifkan GitHub Pages di repository website jika belum aktif.

## 5. API yang digunakan
- POST `/api/register`, POST `/api/login`, GET `/api/me`
- GET/POST `/api/rooms`, POST `/api/rooms/join`
- GET/POST `/api/messages?room=general&after=0`
- GET/PUT `/api/watch?room=general`

## Catatan keamanan dan batasan
- Password di-hash menggunakan PBKDF2-SHA256 dengan salt; password plaintext tidak ditulis ke JSON.
- Sesi ditandatangani HMAC dan kedaluwarsa setelah 7 hari.
- GitHub token dan APP_SECRET hanya disimpan sebagai Worker secrets.
- Jangan pernah mengubah repository database menjadi public.
- Chat dan watch party memakai polling berkala, bukan WebSocket realtime.
- Setiap perubahan JSON menghasilkan commit GitHub. Ini cocok untuk komunitas kecil/prototipe, bukan chat bertrafik tinggi; perubahan bersamaan bisa berbenturan.
- Sebelum membuka ke banyak orang, aktifkan rate limiting/anti-spam di Cloudflare dan siapkan moderasi.
- Video yang dibatasi pemilik, wilayah, atau kebijakan YouTube mungkin tidak bisa di-embed.
