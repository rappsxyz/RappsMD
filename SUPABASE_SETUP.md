# Supabase Setup — RappsMD Community

Ikuti langkah ini satu kali untuk mengaktifkan database user, chat realtime, dan watch party.

## 1. Buat project
1. Buka https://supabase.com/ lalu login.
2. Buat project baru, misalnya `rappsmd-community`.
3. Simpan database password di password manager pribadi. Jangan kirim ke chat dan jangan masukkan ke GitHub.

## 2. Buat tabel dan keamanan
1. Buka project Supabase.
2. Masuk ke **SQL Editor** → **New query**.
3. Buka file `supabase-schema.sql` di repository ini.
4. Salin seluruh SQL, tempel ke SQL Editor, lalu tekan **Run**.
5. Pastikan query selesai tanpa error.

Schema membuat tabel profiles, rooms, room_members, messages, watch_states, fungsi join room, trigger profile, RLS, dan realtime publication.

## 3. Hubungkan website
1. Di Supabase, buka **Project Settings → API** (atau bagian API Keys pada tampilan dashboard terbaru).
2. Salin **Project URL**.
3. Salin **anon/public key** atau **publishable key**. Jangan pernah menggunakan service_role/secret key.
4. Buka `assets/js/supabase-config.js` di GitHub.
5. Ganti `YOUR_SUPABASE_PROJECT_URL` dan `YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY` dengan nilai project milikmu.
6. Commit perubahan.

Anon/publishable key memang digunakan oleh browser; keamanan data bergantung pada RLS yang dibuat oleh SQL schema. Jangan menonaktifkan RLS.

## 4. Atur autentikasi
1. Supabase → **Authentication → URL Configuration**.
2. Isi **Site URL** dengan alamat GitHub Pages, misalnya `https://rappsxyz.github.io/RappsMD/`.
3. Tambahkan alamat yang sama ke **Redirect URLs**.
4. Untuk pengujian, biarkan email confirmation aktif. Pengguna harus membuka email konfirmasi sebelum login jika fitur itu diwajibkan oleh project.

## 5. Jadikan akun pemilik sebagai admin
1. Buka website Community dan register akun milikmu.
2. Konfirmasi email jika diminta, lalu login.
3. Supabase → **SQL Editor** jalankan query berikut, ganti username dengan username akunmu:

```sql
update public.profiles
set role = 'admin'
where username = 'USERNAME_MILIKMU';
```

Role admin adalah penanda awal untuk pengelolaan. Panel moderasi admin khusus belum termasuk pada versi pertama.

## 6. Tes fitur
- Register akun kedua dengan email lain.
- Login dan kirim pesan di General.
- Buat public room dan private room.
- Untuk private room, bagikan kode undangan kepada akun kedua.
- Host room tempel URL video YouTube. Anggota lain di room yang sama akan menerima sinkronisasi play/pause/posisi.

## Catatan penting
- Database project belum dibuat otomatis oleh GitHub; pemilik harus membuat Supabase project dan menjalankan SQL.
- Jangan commit password database, service_role key, atau token rahasia.
- YouTube video yang dibatasi pemilik, wilayah, atau aturan embed tidak bisa dipaksa diputar.
- Watch party menyinkronkan kontrol pemutaran dari host, bukan menyiarkan layar atau audio pribadi.
