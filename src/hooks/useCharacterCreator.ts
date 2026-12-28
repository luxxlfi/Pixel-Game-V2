import { useCallback, useEffect, useState } from 'react';
import { cosmeticsFor, getCosmetic, hairFor } from '../data/assetCatalog';
import { HAIR_COLORS, HAIR_HIGHLIGHTS, SKIN_COLORS } from '../data/hairColors';
import { makeDefaultAppearance, readCharacterSlot, writeCharacterSlot, type CharacterSlot } from '../storage/characterStorage';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';

export type Screen = 'title' | 'creator' | 'catalog' | 'world';

const START_STATUS = 'Pilih opsi untuk menyusun karaktermu.';

/** Puts a character on stage with the hair and clothes they last had. The face goes along, and the first time the clothes do too. */
function switchGender(current: CharacterAppearance, gender: Gender): CharacterAppearance {
  const outfits = { ...current.outfits, [current.gender]: current.cosmetics };
  const { eyes, mouth } = current.cosmetics;
  const own = outfits[gender] ?? current.cosmetics;
  return { ...current, gender, outfits, cosmetics: { ...own, hair: hairFor(gender, own.hair), eyes, mouth } };
}

export function useCharacterCreator() {
  // Continue with the character in the first slot that has one. Going to the catalogue saves in the chosen slot, which would otherwise
  // overwrite it with a new one.
  const [found] = useState(() => ([1, 2, 3] as const).map((slot) => ({ slot, saved: readCharacterSlot(slot) })).find(({ saved }) => saved));
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => found?.saved ?? makeDefaultAppearance());
  /** Whether the player already made a character, and can go straight to the world. */
  const [made, setMade] = useState(found !== undefined);
  const [screen, setScreen] = useState<Screen>('title');
  /** Where the way back from the creator leads. */
  const [creatorFrom, setCreatorFrom] = useState<'title' | 'world'>('title');
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<CosmeticCategory>('shirt');
  /** Whether the catalogue was opened at the wardrobe in the house. */
  const [atWardrobe, setAtWardrobe] = useState(false);
  const [activeSlot, setActiveSlot] = useState<CharacterSlot>(found?.slot ?? 1);
  const [status, setStatus] = useState(START_STATUS);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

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

  const reset = useCallback(() => {
    setAppearance(makeDefaultAppearance());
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

  const save = useCallback(() => {
    const success = writeCharacterSlot(activeSlot, appearance);
    setStatus(success ? `Karakter tersimpan di slot ${activeSlot}.` : 'Browser tidak mengizinkan penyimpanan karakter.');
    return success;
  }, [activeSlot, appearance]);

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

  /** Back from the catalogue, whose last message may be about clothes that the creator does not offer. */
  const edit = useCallback(() => {
    setScreen('creator');
    setStatus(START_STATUS);
  }, []);

  const confirm = useCallback(() => {
    const success = writeCharacterSlot(activeSlot, appearance);
    setMade(true);
    setAtWardrobe(false);
    setScreen('catalog');
    setStatus(success ? `Karakter dikonfirmasi dan disimpan di slot ${activeSlot}.` : 'Karakter dipakai, tapi browser tidak mengizinkan penyimpanan.');
    return success;
  }, [activeSlot, appearance]);

  /** Saves like the way to the catalogue does, so that the clothes from there are kept as well. */
  const enterWorld = useCallback(() => {
    writeCharacterSlot(activeSlot, appearance);
    setMade(true);
    setAtWardrobe(false);
    setScreen('world');
  }, [activeSlot, appearance]);

  const customize = useCallback((from: 'title' | 'world') => {
    setCreatorFrom(from);
    setStatus(START_STATUS);
    setScreen('creator');
  }, []);

  /** The big button of the start menu: new players make their character first. */
  const start = useCallback(() => {
    if (made) setScreen('world');
    else customize('title');
  }, [made, customize]);

  /** Back to where the creator was opened. A character that is already in use keeps its new looks; an unfinished one is not saved yet. */
  const leaveCreator = useCallback(() => {
    if (made) writeCharacterSlot(activeSlot, appearance);
    setScreen(creatorFrom);
  }, [made, activeSlot, appearance, creatorFrom]);

  const openTitle = useCallback(() => setScreen('title'), []);

  const openWardrobe = useCallback(() => {
    setAtWardrobe(true);
    setScreen('catalog');
    setStatus('Pilih pakaiannya, terus balik ke rumah.');
  }, []);

  return {
    appearance,
    screen,
    atWardrobe,
    activeCatalogCategory,
    setActiveCatalogCategory,
    activeSlot,
    setActiveSlot,
    status,
    setStatus,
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
    edit,
    confirm,
    enterWorld,
    creatorFrom,
    customize,
    start,
    leaveCreator,
    openTitle,
    openWardrobe,
  };
}
