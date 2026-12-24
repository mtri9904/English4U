import { useEffect, useRef, useState } from 'react';
import { message } from 'antd';
import type { CopilotReplayAction } from '../types/copilot.types';

export const useCopilotAudioReplay = (skillType: string, sharedListeningAudioUrl?: string | null) => {
    const reviewListeningAudioRef = useRef<HTMLAudioElement | null>(null);
    const [activeReplay, setActiveReplay] = useState<CopilotReplayAction | null>(null);
    const pending = useRef<AbortController | null>(null);

    useEffect(() => {
        setActiveReplay(null);
        return () => pending.current?.abort();
    }, [skillType, sharedListeningAudioUrl]);

    const handlePlayReplayAction = (action: CopilotReplayAction) => {
        const audio = reviewListeningAudioRef.current;
        if (!audio || skillType !== 'LISTENING') {
            message.warning('Âm thanh chưa sẵn sàng.');
            return;
        }
        pending.current?.abort();
        setActiveReplay(null);
        if (action === activeReplay) return;

        const controller = new AbortController();
        pending.current = controller;
        const { signal } = controller;
        const stop = () => {
            if (signal.aborted) return;
            controller.abort();
            setActiveReplay(null);
        };
        const fail = () => {
            if (signal.aborted) return;
            stop();
            message.warning('Không thể phát đoạn nghe này. Vui lòng thử lại.');
        };
        const { playAtSecond: start, endAtSecond: end } = action;
        let timer: number;
        signal.addEventListener('abort', () => {
            window.clearTimeout(timer);
            audio.pause();
            pending.current = null;
        });
        audio.pause();
        setActiveReplay(action);
        audio.addEventListener('error', fail, { signal });
        const play = () => {
            if (!Number.isFinite(start) || start < 0 || start >= audio.duration ||
                end == null || !Number.isFinite(end) || end <= start) return fail();
            const check = () => {
                window.clearTimeout(timer);
                const remaining = end - audio.currentTime;
                if (remaining <= 0) return stop();
                if (!audio.paused) timer = window.setTimeout(check, Math.max(20, remaining * 1000 / audio.playbackRate));
            };
            audio.addEventListener('timeupdate', check, { signal });
            audio.addEventListener('playing', check, { signal });
            audio.addEventListener('pause', () => { if (audio.paused) stop(); }, { signal });
            audio.currentTime = start;
            audio.play().catch(fail);
        };
        if (audio.src !== new URL(action.audioUrl, document.baseURI).href) audio.src = action.audioUrl;
        if (audio.readyState >= 1) play();
        else {
            audio.addEventListener('loadedmetadata', play, { once: true, signal });
            audio.load();
        }
    };

    return { reviewListeningAudioRef, handlePlayReplayAction, activeReplay };
};
