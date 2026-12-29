import { useSyncExternalStore } from 'react';
import { readAccount, watchAccount, type Account } from '../account/account';

export const useAccount = (): Account => useSyncExternalStore(watchAccount, readAccount);
