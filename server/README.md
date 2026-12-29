# Server kampung

Bikin pemain bisa saling ketemu dan ngobrol di kampung. Jalan di Cloudflare sebagai satu Worker dengan satu Durable Object, muat di paket gratis, dan tidak menyimpan apa pun.

- `src/protocol.ts`: apa saja yang dikirim game dan server. Dipakai game juga.
- `src/index.ts`: siapa ada di kampung mana, dan siapa dikabari apa.
- `src/login.ts`: memeriksa login Supabase dengan kunci publiknya. Tidak ada rahasia di folder ini, dan memang tidak perlu.
- `src/words.ts`: menyensor kata kasar, link, dan nomor telepon di nama dan obrolan.

Alamatnya `dunia.lxfi.my.id`, tertulis di `wrangler.jsonc` dan di `src/data/server.ts` milik game.

## Menyalakan server

Cukup sekali, di dashboard Cloudflare: **Workers & Pages > Create > Import a repository**, pilih repo game ini, lalu isi:

| Kolom | Isi |
| --- | --- |
| Project name | `sanverse-dunia` |
| Production branch | `main` |
| Build command | (kosong) |
| Deploy command | `npx wrangler deploy` |
| Root directory | `server` |

Matikan juga build untuk branch selain `main`. Setelah itu, setiap push ke `main` otomatis memperbarui server. Kalau berhasil, https://dunia.lxfi.my.id menampilkan "Dunia Sanverse jalan."

Kalau ada perubahan yang membuat game versi lama tidak bisa lagi bicara dengan server, naikkan `VERSION` di `src/protocol.ts`. Game lama akan meminta pemain memuat ulang halaman.

## Di laptop

```
cd server
npm install
npm run dev
```

Tes `village-server.spec.ts`, `village.spec.ts`, dan `crowd.spec.ts` di `tests/e2e` menyalakan server sendiri, dan dilewati selama `npm install` belum dijalankan di folder ini. Browser tes tidak pernah tersambung ke server asli, lihat `worldUrl` di `src/data/server.ts`.
