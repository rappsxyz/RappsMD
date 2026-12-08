# RappsMD Community — Satu repository GitHub + Cloudflare Worker

Semua file website dan JSON database berada dalam satu repository public: `rappsxyz/RappsMD`. Tidak perlu repository database terpisah.

## Struktur database
Worker akan membuat folder `database/` dan file berikut secara otomatis saat pertama kali dipakai:
- `database/users.json` — username, role, dan hash password. Tidak ada email yang diminta.
- `database/rooms.json` — room publik/private dan keanggotaannya.
- `database/messages.json` — riwayat chat.
- `database/watchparty.json` — ID video YouTube dan status pemutaran.

## Penting: mode testing
Karena repository ini public, siapa pun bisa membaca seluruh file JSON, termasuk data anggota, hash password, room privat, dan chat. Gunakan akun serta password dummy saja. Jangan gunakan password yang dipakai di akun lain, dan jangan simpan data pribadi, token, atau API key di folder database. Web-to-App tidak mengubah visibilitas repository.

## 1. Buat token GitHub
1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Generate token untuk akun `rappsxyz`.
3. Repository access: **Only select repositories** → pilih `RappsMD`.
4. Repository permissions: **Contents: Read and write**.
5. Simpan token secara pribadi. Jangan kirim token ke chat dan jangan masukkan ke file website.

## 2. Deploy Cloudflare Worker
1. Buka Cloudflare Dashboard → Workers & Pages → Create → Create Worker.
2. Deploy Worker, lalu pilih **Edit code**.
3. Ganti isi editor dengan seluruh isi `cloudflare-worker/src/index.js` dari repository ini.
4. Save and Deploy, lalu catat URL Worker.

Di Settings → Variables and Secrets, tambahkan:

**Variables**
- `DB_OWNER` = `rappsxyz`
- `DB_REPO` = `RappsMD`
- `DB_BRANCH` = `main`
- `ALLOWED_ORIGINS` = `https://rappsxyz.github.io`

**Secrets**
- `GITHUB_TOKEN` = fine-grained token tadi.
- `APP_SECRET` = string acak pribadi minimal 32 karakter.
- `ADMIN_USERNAME` = username admin yang akan dibuat saat registrasi pertama (contoh: `rappsxyz`).

Simpan perubahan dan deploy ulang Worker jika diminta. Daftarkan akun dengan username yang sama persis seperti `ADMIN_USERNAME` agar mendapat role admin; akun lain otomatis menjadi member.

Pastikan username yang dipilih pada `ADMIN_USERNAME` sama persis dengan username akun admin saat registrasi. Pendaftaran lain otomatis menjadi member.\n\n## 3. Hubungkan website
1. Buka `assets/js/api-config.js` di repository `RappsMD`.
2. Ganti URL contoh dengan URL Worker milikmu.
3. Commit perubahan.
4. Buka `https://URL-WORKER-MU/health`. Respons `{"ok":true,"service":"RappsMD API"}` berarti Worker aktif.

## Endpoint
- POST `/api/register`, POST `/api/login`, GET `/api/me`
- GET/POST `/api/rooms`, POST `/api/rooms/join`
- GET/POST `/api/messages?room=general&after=0`
- GET/PUT `/api/watch?room=general`

## Batasan
Setiap perubahan JSON membuat commit GitHub. Ini hanya cocok untuk testing/komunitas kecil; chat dan watch party menggunakan polling, bukan WebSocket. Jangan gunakan mode database public untuk komunitas sungguhan atau data nyata.
