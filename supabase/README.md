# Login dan progres online

Game ini menyimpan progres pemain yang login di Supabase. Tanpa login, semuanya tetap di browser.

1. **Database:** buka SQL Editor di project Supabase, tempel isi [setup.sql](setup.sql), lalu Run. Aman dijalankan lagi.
2. **Google:** di Google Auth Platform, buat client "Web application".
   - Authorized JavaScript origins: alamat game, misalnya `https://pixel.lxfi.my.id`
   - Authorized redirect URIs: `<Project URL>/auth/v1/callback`
   - Branding, sebelum Publish app: homepage `https://pixel.lxfi.my.id/`, privacy policy `https://pixel.lxfi.my.id/privasi.html` (isinya di `public/privasi.html`)
3. **Supabase, Authentication, Sign In / Providers, Google:** nyalakan, lalu isi Client ID dan Client Secret dari langkah 2.
4. **Supabase, Authentication, URL Configuration:**
   - Site URL: alamat game
   - Redirect URLs: alamat game, dan `http://localhost:5173/` untuk mencoba di laptop
5. **Game:** Project URL dan publishable key ada di `src/data/server.ts`. Keduanya memang boleh dilihat siapa saja.

Password database, secret key (`sb_secret_...`), dan Client Secret tidak boleh masuk ke repo ini.
