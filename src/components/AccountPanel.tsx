import { useState } from 'react';
import { logOut } from '../account/account';
import { useAccount } from '../hooks/useAccount';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

const SAVING = {
  saved: 'Progres kamu udah tersimpan di akun ini. Masuk pakai akun yang sama di HP atau laptop lain, progresnya ikut.',
  waiting: 'Lagi nyimpan progres terakhir kamu…',
  failed: 'Belum nyambung ke server. Kamu tetap bisa main, progresnya disimpan begitu internetnya balik.',
};

export function AccountPanel({ onClose }: { onClose: () => void }) {
  const { name, saving, note } = useAccount();
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    await logOut();
    setLeaving(false);
  };
  return (
    <WorldPanel title="Akun Kamu" ribbon="blue" onClose={onClose}>
      <div className="settings account">
        <p className="account-name"><PixelIcon name="person" />{name}</p>
        <p role="status">{note ?? SAVING[saving]}</p>
        <p className="guide-version"><a href="/privasi.html" target="_blank" rel="noreferrer">Data apa yang disimpan?</a></p>
        <div className="setting-row">
          <span>Ganti akun?</span>
          <button type="button" className="button wood" disabled={leaving} onClick={() => void leave()}><PixelIcon name="door" />{leaving ? 'Sebentar…' : 'Keluar dari akun'}</button>
        </div>
      </div>
    </WorldPanel>
  );
}
