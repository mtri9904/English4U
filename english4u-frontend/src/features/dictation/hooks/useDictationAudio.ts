import { useCallback, useEffect, useRef, useState } from 'react';
import { CURATED_VOICES } from '../constants/dictation.constants';
import { ENV } from '@/constants/env';

export { CURATED_VOICES };

function audioUrl(text: string, voice: string) {
    const base = (ENV.API_BASE_URL || '/api').replace(/\/+$/, '');
    return `${base}/practice/dictation/audio?text=${encodeURIComponent(text.trim())}&voice=${encodeURIComponent(voice)}`;
}

interface AudioClip {
    controller: AbortController;
    ready: Promise<string | null>;
    url?: string;
}

function releaseClip(clip: AudioClip) {
    clip.controller.abort();
    if (clip.url) URL.revokeObjectURL(clip.url);
}

export function useDictationAudio(initialVoiceId = 'en-US-JennyNeural') {
    const [selectedVoiceId, setSelectedVoiceId] = useState<string>(initialVoiceId);
    const [rate, setRate] = useState<number>(1.0);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
    const [isNeuralMode, setIsNeuralMode] = useState<boolean>(true);

    const clips = useRef(new Map<string, AudioClip>());
    const playbackId = useRef(0);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const synthRef = useRef<SpeechSynthesis | null>(null);
    const lastSpokenTextRef = useRef<string>('');
    const isStoppedRef = useRef<boolean>(false);
    const isDisposedRef = useRef<boolean>(false);

    // Initialize Audio & SpeechSynthesis
    useEffect(() => {
        const cache = clips.current;
        isDisposedRef.current = false;
        if (typeof window !== 'undefined') {
            audioRef.current = new Audio();
            audioRef.current.preload = 'auto';

            if ('speechSynthesis' in window) {
                synthRef.current = window.speechSynthesis;
                window.speechSynthesis.getVoices();
                window.speechSynthesis.onvoiceschanged = () => {
                    window.speechSynthesis.getVoices();
                };
            }

            return () => {
                isDisposedRef.current = true;
                playbackId.current++;
                cache.forEach(releaseClip);
                cache.clear();
                isStoppedRef.current = true;
                if (audioRef.current) {
                    audioRef.current.onplaying = null;
                    audioRef.current.onended = null;
                    audioRef.current.onerror = null;
                    audioRef.current.pause();
                    audioRef.current.removeAttribute('src');
                    audioRef.current.load();
                }
                if (synthRef.current) {
                    synthRef.current.cancel();
                }
            };
        }
    }, []);

    // Stop all audio playback safely without triggering fallback synthesis
    const stop = useCallback((keepSource = false) => {
        playbackId.current++;
        isStoppedRef.current = true;
        if (audioRef.current) {
            audioRef.current.onplaying = null;
            audioRef.current.onended = null;
            audioRef.current.onerror = null;
            audioRef.current.pause();
            if (keepSource) {
                if (audioRef.current.readyState > 0) audioRef.current.currentTime = 0;
            } else {
                audioRef.current.removeAttribute('src');
                audioRef.current.load();
            }
        }
        if (synthRef.current) {
            synthRef.current.cancel();
        }
        setIsPlaying(false);
        setIsLoadingAudio(false);
    }, []);

    // Fallback: Browser local synthesizer with distinct male/female matching and pitch differentiation
    const playWithBrowserSynth = useCallback((cleanText: string, effectiveRate: number) => {
        if (isStoppedRef.current || isDisposedRef.current) return;
        if (!synthRef.current) {
            setIsPlaying(false);
            setIsLoadingAudio(false);
            return;
        }

        synthRef.current.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.rate = effectiveRate;

        const persona = CURATED_VOICES.find((v) => v.id === selectedVoiceId);
        const targetLang = persona?.accent === 'US' ? 'en-US' : persona?.accent === 'UK' ? 'en-GB' : 'en-AU';
        const isMale = persona?.gender === 'male';

        // Set pitch distinctly so male is deep and female is melodic even on basic synthesizers
        utterance.pitch = isMale ? 0.85 : 1.15;

        const voices = synthRef.current.getVoices();
        if (voices.length > 0) {
            // 1. Try finding by persona name
            let match = voices.find(
                (v) =>
                    v.name.toLowerCase().includes(persona?.name.toLowerCase() ?? '') &&
                    v.lang.replace('_', '-').toLowerCase().startsWith(targetLang.toLowerCase())
            );

            // 2. Try finding by gender keywords + target language
            if (!match) {
                const maleKeywords = ['male', 'david', 'guy', 'ryan', 'george', 'mark', 'james', 'richard'];
                const femaleKeywords = ['female', 'zira', 'jenny', 'sonia', 'natasha', 'aria', 'hazel', 'susan', 'samantha', 'karen', 'victoria'];
                const targetKeywords = isMale ? maleKeywords : femaleKeywords;

                match = voices.find(
                    (v) =>
                        v.lang.replace('_', '-').toLowerCase().startsWith(targetLang.toLowerCase()) &&
                        targetKeywords.some((kw) => v.name.toLowerCase().includes(kw))
                );
            }

            // 3. Try finding any voice matching gender across English
            if (!match) {
                const maleKeywords = ['male', 'david', 'guy', 'ryan', 'george', 'mark'];
                const femaleKeywords = ['female', 'zira', 'jenny', 'sonia', 'natasha', 'aria', 'hazel'];
                const targetKeywords = isMale ? maleKeywords : femaleKeywords;

                match = voices.find(
                    (v) =>
                        v.lang.startsWith('en') &&
                        targetKeywords.some((kw) => v.name.toLowerCase().includes(kw))
                );
            }

            // 4. Default to accent match or first English voice
            if (!match) {
                match = voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(targetLang.toLowerCase()))
                    ?? voices.find((v) => v.lang.startsWith('en'));
            }

            if (match) {
                utterance.voice = match;
            }
        }

        utterance.onstart = () => {
            setIsLoadingAudio(false);
            setIsPlaying(true);
        };
        utterance.onend = () => {
            setIsLoadingAudio(false);
            setIsPlaying(false);
        };
        utterance.onerror = () => {
            setIsLoadingAudio(false);
            setIsPlaying(false);
        };

        synthRef.current.speak(utterance);
    }, [selectedVoiceId]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.preservesPitch = true;
        audio.defaultPlaybackRate = rate;
        audio.playbackRate = rate;
    }, [rate]);

    // Only the current and following sentence are kept in memory.
    const loadClip = useCallback((key: string) => {
        const cache = clips.current;
        const existing = cache.get(key);
        if (existing) return existing;

        const controller = new AbortController();
        const clip: AudioClip = {
            controller,
            ready: fetch(key, { signal: controller.signal, cache: 'no-store' })
                .then(async response => {
                    if (!response.ok) throw new Error(String(response.status));
                    const data = await response.blob();
                    if (controller.signal.aborted) return null;
                    clip.url = URL.createObjectURL(data);
                    return clip.url;
                })
                .catch(() => {
                    if (cache.get(key) === clip) cache.delete(key);
                    return null;
                }),
        };
        cache.set(key, clip);
        return clip;
    }, []);

    const preload = useCallback((text: string, nextText?: string) => {
        stop();
        const keys = new Set([text, nextText].flatMap(value =>
            isNeuralMode && value?.trim() ? [audioUrl(value, selectedVoiceId)] : []
        ));
        for (const [key, clip] of clips.current) {
            if (!keys.has(key)) {
                releaseClip(clip);
                clips.current.delete(key);
            }
        }
        keys.forEach(loadClip);
    }, [isNeuralMode, selectedVoiceId, stop, loadClip]);

    // Main speak function using Edge Neural Audio API
    const speak = useCallback(
        async (text: string, customRate?: number, customVoiceId?: string) => {
            const cleanText = text.trim();
            if (!cleanText) return;

            stop(true);
            isStoppedRef.current = false;
            lastSpokenTextRef.current = cleanText;
            const effectiveRate = customRate ?? rate;
            const effectiveVoice = customVoiceId ?? selectedVoiceId;

            if (audioRef.current && isNeuralMode) {
                const audio = audioRef.current;
                const id = playbackId.current;
                const key = audioUrl(cleanText, effectiveVoice);
                const clip = clips.current.get(key);
                let url = key;
                if (clip) {
                    if (!clip.url) setIsLoadingAudio(true);
                    const source = clip.url ?? await clip.ready;
                    if (id !== playbackId.current || isDisposedRef.current) return;
                    if (!source) {
                        setIsLoadingAudio(false);
                        playWithBrowserSynth(cleanText, customRate ?? audio.defaultPlaybackRate);
                        return;
                    }
                    url = source;
                }
                const speed = customRate ?? audio.defaultPlaybackRate;
                if (audio.getAttribute('src') !== url || audio.error) audio.src = url;
                audio.playbackRate = speed;
                setIsLoadingAudio(audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA);

                audioRef.current.onplaying = () => {
                    if (id !== playbackId.current || isStoppedRef.current || isDisposedRef.current) return;
                    setIsLoadingAudio(false);
                    setIsPlaying(true);
                };

                audio.onended = () => stop(Boolean(clip));

                audioRef.current.onerror = (e) => {
                    if (id !== playbackId.current || isStoppedRef.current || isDisposedRef.current) return;
                    console.warn('[DictationAudio] Neural API unavailable, switching to browser synthesis with gender mapping:', e);
                    setIsLoadingAudio(false);
                    playWithBrowserSynth(cleanText, effectiveRate);
                };

                audioRef.current.play().catch((err) => {
                    if (id !== playbackId.current || isStoppedRef.current || isDisposedRef.current) return;
                    if (err.name === 'AbortError') {
                        // User clicked another sound before first loaded; let the new one play
                        return;
                    }
                    console.warn('[DictationAudio] Play interrupted or blocked, falling back:', err);
                    setIsLoadingAudio(false);
                    playWithBrowserSynth(cleanText, effectiveRate);
                });
            } else {
                playWithBrowserSynth(cleanText, effectiveRate);
            }
        },
        [isNeuralMode, playWithBrowserSynth, rate, selectedVoiceId, stop]
    );

    const replay = useCallback(() => {
        if (lastSpokenTextRef.current) {
            speak(lastSpokenTextRef.current);
        }
    }, [speak]);

    return {
        selectedVoiceId,
        setSelectedVoiceId,
        rate,
        setRate,
        isPlaying,
        isLoadingAudio,
        isNeuralMode,
        setIsNeuralMode,
        speak,
        preload,
        replay,
        stop,
        personas: CURATED_VOICES,
    };
}
