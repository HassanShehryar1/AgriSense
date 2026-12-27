import { useSyncExternalStore } from 'react';
import { USE_FAKE_API } from '../config';
import { getLocalStore } from './database';
import { createOfflineReader } from './offlineReader';

// The fake data is already on the phone, so it is not saved again
export const offline = createOfflineReader(async () => (USE_FAKE_API ? null : getLocalStore()));

/** Time (ISO) the shown data was saved, or null while online */
export const useOfflineSince = () => useSyncExternalStore(offline.subscribe, offline.getOfflineSince);
