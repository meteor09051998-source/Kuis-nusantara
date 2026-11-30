# Kuis Nusantara Online — versi lengkap

## Fitur
- Multiplayer online beda kota
- Room 4 karakter
- Maksimal 20 pemain per room
- Lobby
- Host
- 10 soal acak
- 10 detik per soal
- Skor = 100 + bonus kecepatan untuk jawaban benar
- Ranking
- Main lagi
- Bahasa Indonesia
- Mobile friendly
- WebSocket real-time

## Jalankan di komputer
Pastikan Node.js terpasang.

```bash
npm install
npm start
```

Buka http://localhost:10000

## Jalankan di HP Android
Cara termudah adalah deploy online. Jika ingin menjalankan lokal di Android, gunakan Termux + Node.js.

## Deploy online
Paling mudah memakai GitHub + Render.

1. Buat repository GitHub baru.
2. Upload seluruh isi folder ini, jangan upload ZIP sebagai satu-satunya file.
3. Di Render pilih New > Web Service.
4. Hubungkan repository GitHub.
5. Runtime: Node.
6. Build Command: `npm install`
7. Start Command: `npm start`
8. Deploy.
9. Render akan memberikan alamat `https://....onrender.com`.

Setelah online, semua pemain cukup membuka alamat tersebut dari HP masing-masing.
