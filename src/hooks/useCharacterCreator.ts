import { useCallback, useEffect, useState } from 'react';
import { cosmeticCatalog, getCosmetic } from '../data/assetCatalog';
import { HAIR_COLORS, HAIR_HIGHLIGHTS } from '../data/hairColors';
import { makeDefaultAppearance, readCharacterSlot, writeCharacterSlot, type CharacterSlot } from '../storage/characterStorage';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';

export type Screen = 'creator' | 'catalog';
export type CreatorTab = 'hair' | 'outfit' | 'hat' | 'accessory';

export function useCharacterCreator() {
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => makeDefaultAppearance());
  const [screen, setScreen] = useState<Screen>('creator');
  const [activeCreatorTab, setActiveCreatorTab] = useState<CreatorTab>('hair');
  const [activeCatalogCategory, setActiveCatalogCategory] = useState<CosmeticCategory>('hat');
  const [activeSlot, setActiveSlot] = useState<CharacterSlot>(1);
  const [status, setStatus] = useState('Pilih opsi untuk menyusun karaktermu.');

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const selectGender = useCallback((gender: Gender) => {
    setAppearance((current) => ({ ...current, gender }));
  }, []);

  const selectDirection = useCallback((direction: Direction) => {
    setAppearance((current) => ({ ...current, direction }));
  }, []);

  const selectHeight = useCallback((height: Height) => {
    setAppearance((current) => ({ ...current, height }));
  }, []);

  const selectCosmetic = useCallback((category: CosmeticCategory, id: string) => {
    const item = getCosmetic(category, id);
    if (!item) return;
    setAppearance((current) => ({
      ...current,
      // Turn to a view that has artwork for this item, otherwise the choice would appear to do nothing.
      direction: item.directions.includes(current.direction) ? current.direction : item.directions[0] ?? current.direction,
      cosmetics: { ...current.cosmetics, [category]: id },
    }));
    setStatus(`Pilihan ${item.label} dipakai.`);
  }, []);

  const selectHairColor = useCallback((hairColor: string | null) => {
    setAppearance((current) => ({ ...current, hairColor }));
    setStatus(hairColor ? 'Warna rambut diganti.' : 'Warna rambut kembali ke aslinya.');
  }, []);

  const selectHairHighlight = useCallback((hairHighlight: string | null) => {
    setAppearance((current) => ({ ...current, hairHighlight }));
    setStatus(hairHighlight ? 'Warna kilau rambut diganti.' : 'Warna kilau rambut dilepas.');
  }, []);

  const randomize = useCallback(() => {
    const pick = <T,>(values: readonly T[]): T | undefined => values[Math.floor(Math.random() * values.length)];
    setAppearance((current) => {
      const cosmetics = { ...current.cosmetics };
      for (const category of ['hair', 'eyes', 'mouth'] as const) {
        const available = cosmeticCatalog[category];
        if (available.length > 0) cosmetics[category] = pick(available)?.id ?? null;
      }
      return {
        ...current,
        gender: pick(['female', 'male'] as const) ?? current.gender,
        // Eyes and mouth are hidden from behind, so show the whole result from the front.
        direction: 'front',
        height: pick(['short', 'medium', 'tall'] as const) ?? current.height,
        hairColor: pick(HAIR_COLORS)?.value ?? null,
        hairHighlight: pick(HAIR_HIGHLIGHTS)?.value ?? null,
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

  const confirm = useCallback(() => {
    const success = writeCharacterSlot(activeSlot, appearance);
    setScreen('catalog');
    setStatus(success ? `Karakter dikonfirmasi dan disimpan di slot ${activeSlot}.` : 'Karakter dipakai, tapi browser tidak mengizinkan penyimpanan.');
    return success;
  }, [activeSlot, appearance]);

  return {
    appearance,
    screen,
    setScreen,
    activeCreatorTab,
    setActiveCreatorTab,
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
    randomize,
    reset,
    resetOutfit,
    save,
    load,
    confirm,
  };
}
