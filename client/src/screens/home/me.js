import { useAppStore } from '../../store/useAppStore.js';

export const me = () => { const { name, icon } = useAppStore.getState(); return { name, icon }; };
