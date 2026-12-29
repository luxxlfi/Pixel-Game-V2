/** Whoever says something when the player comes close. */
export type Speaker = 'wolf' | 'seller' | 'smith' | 'blue';

/** Their names, and what they say, one line each time that the player comes. */
export const GREETINGS: Record<Speaker, { name: string; lines: string[] }> = {
  wolf: { name: 'Serigala Putih', lines: ['Kamu bawa makanan apa hari ini?', 'Perutku udah bunyi dari tadi. Ada ikan, nggak?', 'Hmm, kayaknya ada bau ikan di sini.'] },
  seller: { name: 'Penjual Toko', lines: ['Halo! Mau nanam apa hari ini?', 'Panen kamu udah banyak? Sini, aku beli.', 'Bibitnya masih seger-seger, lho. Lihat dulu, yuk!'] },
  smith: { name: 'Pandai Besi', lines: ['Bawa kayu, nggak? Tunguku udah mau padam.', 'Kapak buatanku tajem semua. Mau lihat?', 'Hati-hati ya kalau nebang pohon.'] },
  blue: { name: 'Blue', lines: ['Eh, ketemu lagi! Betah nggak di sini?', 'Santai aja, di sini nggak ada yang buru-buru.', 'Lagi nyari apa? Sini, ngobrol dulu.'] },
};
