import { useCallback, useEffect, useState } from 'react';
import { cosmeticsFor, getCosmetic, hairFor } from '../data/assetCatalog';
import { HAIR_COLORS, HAIR_HIGHLIGHTS, SKIN_COLORS } from '../data/hairColors';
import { makeDefaultAppearance, readCharacterSlot, readLastCharacter, tidyName, writeCharacterSlot, writeLastSlot, type CharacterSlot } from '../storage/characterStorage';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';

export type Screen = 'title' | 'creator' | 'world' | 'wardrobe';

const START_STATUS = 'Pilih opsi untuk menyusun karaktermu.';

/** Puts a character on stage with the hair and clothes they last had. The face goes along, and the first time the clothes do too. */
function switchGender(current: CharacterAppearance, gender: Gender): CharacterAppearance {
  const outfits = { ...current.outfits, [current.gender]: current.cosmetics };
  const { eyes, mouth } = current.cosmetics;
  const own = outfits[gender] ?? current.cosmetics;
  return { ...current, gender, outfits, cosmetics: { ...own, hair: hairFor(gender, own.hair), eyes, mouth } };
}

export function useCharacterCreator() {
  const [found] = useState(readLastCharacter);
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => found?.appearance ?? makeDefaultAppearance());
  /** The character that is in use, as it was last saved: what the creator goes back to. Null while the player has not made one. */
  const [kept, setKept] = useState(found);
  /** Whether the browser refused to save the character. */
  const [unsaved, setUnsaved] = useState(false);
  const [screen, setScreen] = useState<Screen>('title');
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<CosmeticCategory>('shirt');
  const [activeSlot, setActiveSlot] = useState<CharacterSlot>(found?.slot ?? 1);
  const [status, setStatus] = useState(START_STATUS);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const selectName = useCallback((name: string) => {
    setAppearance((current) => ({ ...current, name }));
  }, []);

  const selectGender = useCallback((gender: Gender) => {
    setAppearance((current) => switchGender(current, gender));
    setStatus(`Karakter ${gender === 'male' ? 'Cowok' : 'Cewek'} dipilih.`);
  }, []);

  /** The status stays: turning the character is a way to look at what was just put on. */
  const selectDirection = useCallback((direction: Direction) => {
    setAppearance((current) => ({ ...current, direction }));
  }, []);

  const selectHeight = useCallback((height: Height) => {
    setAppearance((current) => ({ ...current, height }));
    setStatus('Tinggi badan diganti.');
  }, []);

  /** Pass null to take off what is worn in this category. */
  const selectCosmetic = useCallback((category: CosmeticCategory, id: string | null) => {
    const item = getCosmetic(category, id);
    if (id !== null && !item) return;
    setAppearance((current) => ({
      ...current,
      // Turn to a view that has artwork for this item, otherwise the choice would appear to do nothing.
      direction: !item || item.directions.includes(current.direction) ? current.direction : item.directions[0] ?? current.direction,
      cosmetics: { ...current.cosmetics, [category]: id },
    }));
    const hint = ['hair', 'eyes', 'mouth'].includes(category) ? '' : ' Klik lagi untuk melepas.';
    setStatus(item ? `Pilihan ${item.label} dipakai.${hint}` : 'Item dilepas.');
  }, []);

  const selectHairColor = useCallback((hairColor: string | null) => {
    setAppearance((current) => ({ ...current, hairColor }));
    setStatus(hairColor ? 'Warna rambut diganti.' : 'Warna rambut kembali ke aslinya.');
  }, []);

  const selectHairHighlight = useCallback((hairHighlight: string | null) => {
    setAppearance((current) => ({ ...current, hairHighlight }));
    setStatus(hairHighlight ? 'Warna kilau rambut diganti.' : 'Warna kilau rambut dilepas.');
  }, []);

  const selectSkinColor = useCallback((skinColor: string | null) => {
    setAppearance((current) => ({ ...current, skinColor }));
    setStatus(skinColor ? 'Warna kulit diganti.' : 'Warna kulit kembali ke aslinya.');
  }, []);

  const randomize = useCallback(() => {
    const pick = <T,>(values: readonly T[]): T | undefined => values[Math.floor(Math.random() * values.length)];
    setAppearance((previous) => {
      const current = switchGender(previous, pick(['female', 'male'] as const) ?? previous.gender);
      const cosmetics = { ...current.cosmetics };
      for (const category of ['hair', 'eyes', 'mouth'] as const) {
        const available = cosmeticsFor(category, current.gender);
        if (available.length > 0) cosmetics[category] = pick(available)?.id ?? null;
      }
      return {
        ...current,
        // Eyes and mouth are hidden from behind, so show the whole result from the front.
        direction: 'front',
        height: pick(['short', 'medium', 'tall'] as const) ?? current.height,
        hairColor: pick(HAIR_COLORS)?.value ?? null,
        hairHighlight: pick(HAIR_HIGHLIGHTS)?.value ?? null,
        skinColor: pick(SKIN_COLORS)?.value ?? null,
        cosmetics,
      };
    });
    setStatus('Tampilan karakter diacak.');
  }, []);

  /** Back to the looks that everybody starts with. The clothes stay: they are only changed at the wardrobe. */
  const reset = useCallback(() => {
    setAppearance((previous) => {
      const fresh = makeDefaultAppearance();
      const { outfits, cosmetics, equipped } = switchGender(previous, fresh.gender);
      const { hair, eyes, mouth } = fresh.cosmetics;
      return { ...fresh, name: previous.name, outfits, equipped, cosmetics: { ...cosmetics, hair, eyes, mouth } };
    });
    setStatus('Tampilan karakter dikembalikan ke awal.');
  }, []);

  const resetOutfit = useCallback(() => {
    setAppearance((current) => ({
      ...current,
      cosmetics: {
        ...current.cosmetics,
        face: null,
        skinTone: null,
        shirt: null,
        pants: null,
        shoes: null,
        hat: null,
        glasses: null,
        accessory: null,
      },
      equipped: {},
    }));
    setStatus('Item outfit dikosongkan.');
  }, []);

  /** Saves the character as it is now, and uses it from here on, also if the browser does not allow saving. */
  const keep = useCallback(() => {
    const success = writeCharacterSlot(activeSlot, appearance);
    writeLastSlot(activeSlot);
    setKept({ slot: activeSlot, appearance });
    setUnsaved(!success);
    return success;
  }, [activeSlot, appearance]);

  const save = useCallback(() => {
    const success = keep();
    setStatus(success ? `Karakter tersimpan di slot ${activeSlot}.` : 'Browser tidak mengizinkan penyimpanan karakter.');
    return success;
  }, [activeSlot, keep]);

  const load = useCallback(() => {
    const saved = readCharacterSlot(activeSlot);
    if (!saved) {
      setStatus(`Slot ${activeSlot} kosong atau datanya tidak valid.`);
      return false;
    }
    setAppearance(saved);
    setStatus(`Karakter dari slot ${activeSlot} dimuat.`);
    return true;
  }, [activeSlot]);

  /** Saves the finished character, which then waits at the start menu. Others will meet it, so it needs a name. */
  const confirm = useCallback(() => {
    if (!tidyName(appearance.name)) {
      setStatus('Kasih nama karaktermu dulu, ya.');
      return false;
    }
    keep();
    setScreen('title');
    return true;
  }, [appearance.name, keep]);

  /** Leaves the creator without saving. Somebody who is still making the first character finds it unfinished the next time. */
  const cancel = useCallback(() => {
    if (kept) {
      setAppearance(kept.appearance);
      setActiveSlot(kept.slot);
    }
    setScreen('title');
  }, [kept]);

  const customize = useCallback(() => {
    setStatus(START_STATUS);
    setScreen('creator');
  }, []);

  /** The big button of the start menu: new players make their character first. */
  const start = useCallback(() => {
    if (kept) setScreen('world');
    else customize();
  }, [kept, customize]);

  const openTitle = useCallback(() => setScreen('title'), []);

  const openWardrobe = useCallback(() => {
    setScreen('wardrobe');
    setStatus('Pilih pakaiannya, terus tekan Pakai item.');
  }, []);

  const closeWardrobe = useCallback(() => {
    keep();
    setScreen('world');
  }, [keep]);

  return {
    appearance,
    screen,
    made: kept !== null,
    unsaved,
    activeCatalogCategory,
    setActiveCatalogCategory,
    activeSlot,
    setActiveSlot,
    status,
    setStatus,
    selectName,
    selectGender,
    selectDirection,
    selectHeight,
    selectCosmetic,
    selectHairColor,
    selectHairHighlight,
    selectSkinColor,
    randomize,
    reset,
    resetOutfit,
    save,
    load,
    confirm,
    cancel,
    customize,
    start,
    openTitle,
    openWardrobe,
    closeWardrobe,
  };
}
