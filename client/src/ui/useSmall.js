import { useSyncExternalStore } from 'react';

// A phone, either way up: where a side panel becomes a sheet and one screen becomes two.
const query = window.matchMedia('(max-width: 760px), (max-height: 480px)');
const listen = (fn) => { query.addEventListener('change', fn); return () => query.removeEventListener('change', fn); };
export const useSmall = () => useSyncExternalStore(listen, () => query.matches);
