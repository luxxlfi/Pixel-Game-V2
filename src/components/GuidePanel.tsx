import { version } from '../../package.json';
import { coinText } from '../data/coins';
import { getLand } from '../data/farm';
import { STONE_HOUSE } from '../data/house';
import { CAN_SIZE } from '../data/items';
import { WorldPanel } from './WorldPanel';


/** How to play. about: start with what the game is. */
export function GuidePanel({ about = false, onClose }: { about?: boolean; onClose: () => void }) {
  return (
    <WorldPanel title={about ? 'Tentang Game' : 'Cara Main'} ribbon="green" onClose={onClose}>
      <div className="guide">
        {about && (
          <>
            <p><b>Sanverse</b> itu game santai. Kamu punya rumah kayu sama kolam sendiri: mancing, kasih ikannya ke serigala, terus kumpulin koin buat beli pancing yang lebih bagus dan buka kebun sendiri.</p>
            <h3>Cara main</h3>
          </>
        )}
        <ol>
          <li>Ambil <b>Pancing Kayu</b> di rak dalam rumah.</li>
          <li>Pegang pancingnya: tekan kotaknya di bar bawah.</li>
          <li>Berdiri di dermaga, terus tekan airnya buat lempar kail.</li>
          <li>Pas ikannya nyambar, tekan waktu garisnya di hijau.</li>
          <li>Kasih makan <b>Serigala Putih</b> di pasar kampung. Tiap dikasih ikan, dia ngasih kamu koin.</li>
        </ol>
        <h3>Naik level</h3>
        <p>Tiap dapat ikan, ngerjain kebun, panen, sama nebang pohon, kamu dapat <b>EXP</b>. Kalau barnya penuh, kamu naik level: dapat bonus koin, dan ada barang baru yang bisa dibeli. Tekan level kamu di kiri atas buat lihat daftarnya.</p>
        <h3>Berkebun</h3>
        <ol>
          <li>Naik ke <b>Level {getLand(1).needs}</b> dan kumpulin {coinText(getLand(1).price)} koin, terus baca papan di halaman rumah buat buka <b>kebun</b>.</li>
          <li>Beli bibit di <b>Toko Sanverse</b> di kampung.</li>
          <li>Ambil <b>cangkul</b> sama <b>penyiram</b> di gudang di atas kebun.</li>
          <li>Pegang cangkulnya buat nyangkul tanah, terus pegang bibitnya buat nanam.</li>
          <li>Pegang penyiramnya, terus siram tiap tanahnya kering. Tanaman cuma tumbuh kalau tanahnya basah.</li>
          <li>Sekali isi cukup buat {CAN_SIZE} kali siram. Airnya habis? Pegang penyiramnya di dekat kolam, terus tekan airnya.</li>
          <li>Udah berbuah? Panen, terus jual ke Toko Sanverse.</li>
          <li>Tanaman dibagi 3 tier, dan tiap tier punya kebun sendiri. Tier 2 dan 3 bisa dipanen terus. Mau ganti tanaman? <b>Cabut</b> aja.</li>
          <li>Pohon pisang sama kelapa yang udah gede harus ditebang. Ambil <b>kapak</b> di tunggul depan rumah, pegang, terus tebang. Kamu dapat kayu, dan petaknya bisa ditanami lagi.</li>
          <li>Jual kayunya ke <b>Pandai Besi</b> di kampung. Dia juga jual kapak yang lebih bagus.</li>
        </ol>
        <h3>Ketemu pemain lain</h3>
        <ol>
          <li>Pergi ke <b>kampung</b>. Pemain lain yang lagi di sana kelihatan jalan-jalan, dan jadi titik biru di peta kecil.</li>
          <li>Tekan orangnya buat lihat nama sama levelnya.</li>
          <li>Udah login? Tekan <b>Ngobrol</b> buat kirim pesan. Semua orang di kampung bisa baca, jadi jangan tulis nomor HP, alamat, atau password.</li>
          <li>Ada yang ganggu? Tekan orangnya, terus <b>Bisukan</b>.</li>
        </ol>
        <p>Mau ganti baju, topi, atau aksesori? Buka <b>lemari</b> di dalam rumah.</p>
        <p>Udah <b>Level {STONE_HOUSE.needs}</b> dan punya {coinText(STONE_HOUSE.price)} koin? Baca papan di depan rumah buat <b>upgrade rumah</b>. Rumahnya jadi lebih luas, kotaknya jadi 2, dan halamannya ikut melebar.</p>
        <dl className="with-keys">
          <div><dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt><dd>Jalan, bisa juga pakai tombol panah</dd></div>
          <div><dt><kbd>E</kbd></dt><dd>Buka pintu, ambil, ngobrol, kerja di kebun, isi air</dd></div>
          <div><dt><kbd>Q</kbd></dt><dd>Cabut tanaman tier 2 dan 3, tebang pohon tier 3</dd></div>
          <div><dt><kbd>Enter</kbd></dt><dd>Ngobrol sama pemain lain di kampung</dd></div>
          <div><dt><kbd>I</kbd></dt><dd>Buka tas</dd></div>
          <div><dt><kbd>1</kbd>–<kbd>5</kbd></dt><dd>Pegang barang di bar bawah</dd></div>
          <div><dt><kbd>+</kbd><kbd>-</kbd></dt><dd>Zoom in dan zoom out, bisa juga pakai roda mouse</dd></div>
          <div><dt><kbd>Esc</kbd></dt><dd>Buka menu, atau tutup jendela</dd></div>
        </dl>
        <p className="with-touch">Jalan pakai tombol panah di kiri bawah. Tombol lain muncul sendiri kalau kamu dekat pintu, rak, gudang, kolam, serigala, toko, pandai besi, atau di kebun. Zoom pakai tombol + dan - di peta kecil.</p>
        {about && <p className="guide-version">Versi {version} · <a href="/privasi.html" target="_blank" rel="noreferrer">Kebijakan privasi</a></p>}
      </div>
    </WorldPanel>
  );
}
