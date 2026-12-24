import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';
import { userKeys } from '@/features/students';
import { sessionQueryKeys } from './useSessionQueries';

export interface WritingStatus {
    state: 'Pending' | 'Processing' | 'Failed' | 'Completed' | 'Inactive' | 'Disconnected';
    completed: number;
    version: number;
}

export function useWritingStatus(sessionId: string, enabled: boolean) {
    const client = useQueryClient();
    const [attempt, setAttempt] = useState(0);
    const [status, setStatus] = useState<WritingStatus>();
    useEffect(() => {
        setStatus(undefined);
        if (!enabled) return;
        const controller = new AbortController();
        const { signal } = controller;
        let timer: ReturnType<typeof setTimeout>;
        let version: number | undefined;
        let errors = 0;
        const started = Date.now();
        const watch = async () => {
            try {
                // The server waits for a state change or a 25s heartbeat.
                const next = await callApi<WritingStatus>(ApiRouters.SESSION.WRITING_STATUS(sessionId),
                    { version }, 'get', undefined, { signal, timeout: 35000 });
                if (signal.aborted) return;
                if (next.state === 'Completed' || next.state === 'Inactive') {
                    await client.invalidateQueries({ queryKey: sessionQueryKeys.all });
                    if (signal.aborted) return;
                    if (next.state === 'Completed') void client.invalidateQueries({ queryKey: userKeys.profile });
                }
                setStatus(next);
                if (next.state !== 'Pending' && next.state !== 'Processing') return;
                version = next.version;
                errors = 0;
            } catch {
                if (signal.aborted) return;
                errors++;
            }
            if (errors >= 3 || Date.now() - started > 10 * 60_000) {
                setStatus({ state: 'Disconnected', completed: 0, version: -1 });
                return;
            }
            timer = setTimeout(watch, errors ? 1000 * 2 ** errors : 500);
        };
        void watch();
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [client, enabled, sessionId, attempt]);
    return { status, reconnect: () => setAttempt(value => value + 1) };
}
