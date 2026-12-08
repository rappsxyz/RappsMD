# RappsMD — WhatsApp Automation Engine

Bot WhatsApp modular berbasis Node.js dan Baileys. Source code, arsitektur, dan desain command deck dibuat khusus untuk repository ini; ZIP referensi hanya dipakai untuk melihat ide fitur.

## Menjalankan

1. Gunakan Node.js 20 atau lebih baru.
2. Clone repository ini.
3. Jalankan `npm install`.
4. Salin `.env.example` menjadi `.env`.
5. Isi `PAIRING_NUMBER` dan `OWNER_NUMBER` dengan nomor format internasional tanpa tanda plus.
6. Jalankan `npm start`, lalu masukkan pairing code melalui WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon.

Jangan unggah folder `session/`, `.env`, atau kredensial WhatsApp ke GitHub. Untuk hosting 24 jam, gunakan server Node.js/VPS yang selalu aktif dan penyimpanan persisten.

## Command

- Umum: `.menu`, `.ping`, `.botinfo`
- Akun: `.profile`, `.daily`, `.rank`
- Tools: `.calc`, `.qr`, `.sticker`
- AI opsional: `.ai` (memerlukan `OPENAI_API_KEY`)
- Grup: `.groupinfo`, `.welcome`, `.antilink`, `.tagall`, `.kick`, `.promote`, `.demote`, `.open`, `.close`, `.linkgc`
- Owner: `.mode`, `.setprefix`, `.notify`, `.announce`, `.restart`

Perintah moderasi grup membutuhkan izin admin yang sesuai. Fitur anti-link membutuhkan bot menjadi admin agar dapat menghapus pesan.

## Notifikasi lintas platform

Atur satu atau beberapa tujuan berikut di environment:
- `WA_NOTIFICATION_JID`: JID grup WhatsApp.
- `WA_CHANNEL_JID`: JID channel/newsletter WhatsApp yang dapat diakses akun bot.
- `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`: bot Telegram dan tujuan notifikasi.

Perintah `.announce` mengirim pengumuman hanya ke tujuan notifikasi yang dikonfigurasi. Ini tidak otomatis menautkan bot Telegram lama; integrasi Telegram membutuhkan token bot dan ID tujuan yang valid.

## Keamanan dan catatan

- Session dan environment rahasia dikecualikan dari Git.
- Database JSON lokal dibuat otomatis di `data/database.json`.
- Daily reward: 100 points dan 25 EXP per hari.
- Jalankan dengan process manager (misalnya PM2) untuk auto-restart setelah proses berhenti.
- Baileys adalah library tidak resmi yang berinteraksi dengan WhatsApp Web; gunakan secara wajar dan patuhi ketentuan WhatsApp.
