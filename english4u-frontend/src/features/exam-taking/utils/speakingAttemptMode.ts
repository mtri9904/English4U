import type { ListeningAttemptMode } from './listeningSession.utils';

const key = (id: string) => 'english4u:speaking-session:' + id;
const modes = new Map<string, ListeningAttemptMode>();

export function setSpeakingAttemptMode(id: string, mode: ListeningAttemptMode) {
    modes.set(id, mode);
    try { localStorage.setItem(key(id), mode); } catch { /* Keep this tab usable without storage. */ }
}

export function isSpeakingPractice(id: string) {
    if (modes.has(id)) return modes.get(id) === 'practice';
    try { return localStorage.getItem(key(id)) === 'practice'; } catch { return false; }
}
