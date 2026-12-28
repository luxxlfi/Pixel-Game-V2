import { useSyncExternalStore } from 'react';
import { readSound, watchSound, type SoundSettings } from '../audio/sound';

export const useSound = (): SoundSettings => useSyncExternalStore(watchSound, readSound);
