import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUpdatePracticeSessionAnswersMutation } from './useSessionQueries';
import type { PracticeSessionDto } from '../types/session.types';

type Answers = Record<string, string>;

function readDraft(key: string): Answers {
    try {
        const draft = JSON.parse(localStorage.getItem(key) ?? '{}');
        return Object.fromEntries(Object.entries(draft).filter((entry): entry is [string, string] =>
            typeof entry[1] === 'string' && /^[a-f0-9-]{36}$/i.test(entry[0])));
    } catch { return {}; }
}

export function useAnswerAutosave(sessionId: string, session: PracticeSessionDto | undefined | null,
    field: 'questionId' | 'writingTaskId') {
    const { mutateAsync, isPending } = useUpdatePracticeSessionAnswersMutation();
    const [autosaveLabel, setLabel] = useState('Chưa lưu');
    const active = session?.status === 'InProgress' && session.sessionId === sessionId;
    const state = useMemo(() => {
        const key = 'answers:' + sessionId;
        return {
            key, dirty: active ? readDraft(key) : {} as Answers,
            initialized: false, timer: null as number | null, saved: null as number | null,
            saving: null as Promise<boolean> | null, mounted: false,
        };
    }, [sessionId, active]);

    const persist = useCallback(() => {
        try {
            if (Object.keys(state.dirty).length) localStorage.setItem(state.key, JSON.stringify(state.dirty));
            else localStorage.removeItem(state.key);
        } catch { /* Private browsing can block storage. Keep pending edits in memory. */ }
    }, [state]);

    const flushAnswers = useCallback(async (): Promise<boolean> => {
        if (!active) return true;
        if (state.saving) return state.saving;
        const save = async () => {
            do {
                const snapshot = { ...state.dirty };
                const timeRemaining = state.timer;
                const answers = Object.entries(snapshot).map(([id, value]) => ({
                    [field]: id, answerText: value || null,
                }));
                if (!answers.length && timeRemaining === state.saved) break;
                if (state.mounted) setLabel('Đang lưu...');
                try {
                    await mutateAsync({ sessionId, data: { timeRemaining, answers } });
                } catch {
                    if (state.mounted) setLabel('Chưa lưu được, sẽ tự thử lại');
                    return false;
                }
                state.saved = timeRemaining;
                for (const [id, value] of Object.entries(snapshot)) {
                    if (state.dirty[id] === value) delete state.dirty[id];
                }
                if (answers.length && state.mounted) persist();
            } while (Object.keys(state.dirty).length);
            if (state.mounted) setLabel('Đã lưu tự động');
            return true;
        };
        state.saving = save().finally(() => { state.saving = null; });
        return state.saving;
    }, [active, field, mutateAsync, persist, sessionId, state]);

    const debounce = useRef<number | undefined>(undefined);
    useEffect(() => {
        state.mounted = true;
        if (!active) {
            if (session?.status === 'Completed') persist();
            return;
        }
        const interval = window.setInterval(flushAnswers, 15000);
        window.addEventListener('online', flushAnswers);
        if (Object.keys(state.dirty).length) debounce.current = window.setTimeout(flushAnswers, 100);
        return () => {
            state.mounted = false;
            window.clearTimeout(debounce.current);
            window.clearInterval(interval);
            window.removeEventListener('online', flushAnswers);
            if (Object.keys(state.dirty).length) void flushAnswers();
        };
    }, [active, flushAnswers, persist, session?.status, state]);

    const queueAnswer = (id: string, value: string) => {
        state.dirty[id] = value;
        persist();
        setLabel('Chưa lưu');
        window.clearTimeout(debounce.current);
        debounce.current = window.setTimeout(flushAnswers, 900);
    };
    return { state, queueAnswer, flushAnswers, autosaveLabel, isPending };
}
