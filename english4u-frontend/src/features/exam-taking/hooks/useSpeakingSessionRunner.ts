import { isSpeakingPractice } from '../utils/speakingAttemptMode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { message } from 'antd';
import {
    usePracticeSessionQuery,
    useUpdatePracticeSessionAnswersMutation,
    useUploadPracticeSpeakingRecordingMutation,
} from './useSessionQueries';
import { useSpeakingRecorder } from './useSpeakingRecorder';
import { useSpeakingPromptPlayback } from './useSpeakingPromptPlayback';
import type { PracticeSessionSpeakingAnalyticsDto } from '../types/session.types';
import type { SpeakingVisemeCue } from '../utils/speakingPlayback.utils';
import { uploadToCloudinary } from '@/shared/lib/cloudinary';
import { FINAL_PHRASES, TRANSITION_PHRASES } from '../constants/speakingSession.constants';
import {
    SpeakingPromptEntry,
    buildSpeakingAnswerMap,
    formatSeconds,
    getNextPromptQuestionId,
    getPreparationLimitSeconds,
    getRecordingLimitSeconds,
    getSpeakingPromptEntries,
    normalizeCueCardPoints,
} from '../utils/speakingSession.utils';

export const useSpeakingSessionRunner = (sessionId: string) => {
    const navigate = useNavigate();
    const practice = isSpeakingPractice(sessionId);
    const savingDraft = useRef(false);
    const [isSavingDraft, setSavingDraft] = useState(false);
    const { data: session, isLoading, error } = usePracticeSessionQuery(sessionId);
    const updateAnswersMutation = useUpdatePracticeSessionAnswersMutation();
    const uploadSpeakingRecordingMutation = useUploadPracticeSpeakingRecordingMutation();

    const {
        permissionState,
        audioLevel,
        elapsedSeconds,
        isRecording,
        lastRecording,
        discardRecording,
        errorMessage: recorderErrorMessage,
        startRecording,
        stopRecording,
    } = useSpeakingRecorder();

    const {
        activeQuestionId: promptPlaybackQuestionId,
        isPreparing: isPreparingPromptPlayback,
        isPlaying: isPromptPlaying,
        playbackMode: promptPlaybackMode,
        audioLevel: promptAudioLevel,
        activeViseme,
        playPrompt,
        stopPlayback: stopPromptPlayback,
    } = useSpeakingPromptPlayback();

    const promptEntries = useMemo(() => getSpeakingPromptEntries(session), [session]);
    const answerMap = useMemo(() => buildSpeakingAnswerMap(session), [session]);

    const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
    const [cueCardDrafts, setCueCardDrafts] = useState<Record<string, string>>({});
    const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const [nextSeconds, setNextSeconds] = useState(0);
    const pendingTurn = useRef<{ from: string; session: string } | null>(null);
    const stopPromptPlaybackRef = useRef(stopPromptPlayback);
    const stopRecordingRef = useRef(stopRecording);

    useEffect(() => {
        stopPromptPlaybackRef.current = stopPromptPlayback;
        stopRecordingRef.current = stopRecording;
    }, [stopPromptPlayback, stopRecording]);

    const lastActiveTimeRef = useRef<number>(0);
    const nextTimeoutRef = useRef<number | null>(null);
    const [prepStartedAtByQuestionId, setPrepStartedAtByQuestionId] = useState<Record<string, number>>({});
    const [clockNow, setClockNow] = useState(() => Date.now());
    const [queuedAutoRecordingQuestionId, setQueuedAutoRecordingQuestionId] = useState<string | null>(null);
    const [uploadingQuestionIds, setUploadingQuestionIds] = useState<string[]>([]);
    const [localDurationByQuestionId, setLocalDurationByQuestionId] = useState<Record<string, number>>({});
    const [localTranscriptByQuestionId, setLocalTranscriptByQuestionId] = useState<Record<string, string>>({});
    const [localSpeakingAnalyticsByQuestionId, setLocalSpeakingAnalyticsByQuestionId] = useState<
        Record<string, PracticeSessionSpeakingAnalyticsDto | null>
    >({});
    const lastPersistedTimeRef = useRef<number | null>(null);
    const recordingTargetQuestionIdRef = useRef<string | null>(null);
    const activeSessionIdRef = useRef(sessionId);
    const promptEntriesRef = useRef<SpeakingPromptEntry[]>(promptEntries);
    const lastHandledBlob = useRef<Blob | null>(null);
    const autoStarted = useRef(new Set<string>());
    const [startingMic, setStartingMic] = useState(false);
    const isMountedRef = useRef(true);

    useEffect(() => {
        activeSessionIdRef.current = sessionId;
    }, [sessionId]);

    useEffect(() => {
        promptEntriesRef.current = promptEntries;
    }, [promptEntries]);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    // Silence detection: 5s silence auto stop
    useEffect(() => {
        if (practice || !isRecording) {
            lastActiveTimeRef.current = 0;
            return;
        }

        if (lastActiveTimeRef.current === 0) {
            lastActiveTimeRef.current = Date.now();
        }

        const threshold = 0.08;
        const silenceTimeout = 5000;

        if (audioLevel >= threshold) {
            lastActiveTimeRef.current = Date.now();
        } else {
            const elapsed = Date.now() - lastActiveTimeRef.current;
            if (elapsed >= silenceTimeout) {
                void stopRecording();
                message.info('Đã tự động dừng ghi âm do không phát hiện giọng nói trong 5 giây.');
            }
        }
    }, [practice, audioLevel, isRecording, stopRecording]);

    const updateRecordingTargetQuestionId = useCallback((questionId: string | null) => {
        recordingTargetQuestionIdRef.current = questionId;
    }, []);

    const markQuestionUploading = useCallback((questionId: string) => {
        setUploadingQuestionIds((current) =>
            current.includes(questionId) ? current : [...current, questionId],
        );
    }, []);

    const unmarkQuestionUploading = useCallback((questionId: string) => {
        setUploadingQuestionIds((current) => current.filter((currentId) => currentId !== questionId));
    }, []);

    const hasResolvedTranscriptOrAnalytics = useCallback((questionId: string) => {
        const savedAnswer = answerMap.get(questionId);

        return (
            !!localTranscriptByQuestionId[questionId]?.trim() ||
            !!savedAnswer?.transcriptText?.trim() ||
            localSpeakingAnalyticsByQuestionId[questionId] != null ||
            savedAnswer?.speakingAnalytics != null
        );
    }, [answerMap, localSpeakingAnalyticsByQuestionId, localTranscriptByQuestionId]);

    const hasPromptResponse = useCallback((questionId: string) => {
        const savedAnswer = answerMap.get(questionId);

        return (
            hasResolvedTranscriptOrAnalytics(questionId) ||
            !!savedAnswer?.answerText?.trim() ||
            !!savedAnswer?.audioUrl ||
            (savedAnswer?.durationSeconds ?? 0) > 0 ||
            (localDurationByQuestionId[questionId] ?? 0) > 0
        );
    }, [answerMap, hasResolvedTranscriptOrAnalytics, localDurationByQuestionId]);

    useEffect(() => {
        if (uploadingQuestionIds.length === 0) {
            return;
        }

        const resolvedQuestionIds = uploadingQuestionIds.filter((questionId) =>
            hasResolvedTranscriptOrAnalytics(questionId),
        );

        if (resolvedQuestionIds.length === 0) {
            return;
        }

        setUploadingQuestionIds((current) =>
            current.filter((questionId) => !resolvedQuestionIds.includes(questionId)),
        );
    }, [hasResolvedTranscriptOrAnalytics, uploadingQuestionIds]);

    const lockedPart2QuestionIds = useMemo(() => {
        const lockedQuestionIds = new Set<string>();
        const part2EntriesByPartId = new Map<string, SpeakingPromptEntry[]>();

        promptEntries
            .filter((entry) => entry.partNumber === 2)
            .forEach((entry) => {
                const currentEntries = part2EntriesByPartId.get(entry.partId) ?? [];
                currentEntries.push(entry);
                part2EntriesByPartId.set(entry.partId, currentEntries);
            });

        part2EntriesByPartId.forEach((entries) => {
            let previousPromptAnswered = true;

            entries.forEach((entry) => {
                if (!previousPromptAnswered) {
                    lockedQuestionIds.add(entry.question.id);
                    return;
                }

                previousPromptAnswered = hasPromptResponse(entry.question.id) || uploadingQuestionIds.includes(entry.question.id);
            });
        });

        return lockedQuestionIds;
    }, [hasPromptResponse, promptEntries, uploadingQuestionIds]);

    const defaultQuestionId = useMemo(() => {
        const firstUnanswered = promptEntries.find(
            (entry) =>
                !hasPromptResponse(entry.question.id) &&
                !lockedPart2QuestionIds.has(entry.question.id),
        );

        return firstUnanswered?.question.id ?? promptEntries[0]?.question.id ?? null;
    }, [hasPromptResponse, lockedPart2QuestionIds, promptEntries]);

    const activeQuestionId = selectedQuestionId ?? defaultQuestionId ?? '';
    const activePrompt = useMemo(
        () => promptEntries.find((entry) => entry.question.id === activeQuestionId) ?? promptEntries[0] ?? null,
        [activeQuestionId, promptEntries],
    );

    const activeSavedAnswer = activeQuestionId ? answerMap.get(activeQuestionId) : undefined;

    const preparationLimitSeconds = getPreparationLimitSeconds(activePrompt);
    const prepStartedAt = activePrompt ? prepStartedAtByQuestionId[activePrompt.question.id] : undefined;
    const hasPreparationStarted = prepStartedAt != null;
    const preparationElapsedSeconds = hasPreparationStarted
        ? Math.max(0, Math.floor((clockNow - prepStartedAt) / 1000))
        : 0;
    const preparationRemainingSeconds = preparationLimitSeconds > 0
        ? Math.max(0, preparationLimitSeconds - preparationElapsedSeconds)
        : 0;

    useEffect(() => {
        if (!selectedQuestionId && defaultQuestionId) {
            setSelectedQuestionId(defaultQuestionId);
        }
    }, [defaultQuestionId, selectedQuestionId]);

    useEffect(() => {
        if (selectedQuestionId && lockedPart2QuestionIds.has(selectedQuestionId)) {
            setSelectedQuestionId(defaultQuestionId);
        }
    }, [defaultQuestionId, lockedPart2QuestionIds, selectedQuestionId]);

    useEffect(() => {
        if (session?.timeRemaining == null) {
            return;
        }

        setTimeRemaining(session.timeRemaining);
        lastPersistedTimeRef.current = session.timeRemaining;
    }, [session?.sessionId, session?.timeRemaining]);

    useEffect(() => {
        if (session?.status !== 'InProgress') {
            return;
        }

        const interval = window.setInterval(() => setClockNow(Date.now()), 1000);
        return () => window.clearInterval(interval);
    }, [session?.status]);

    useEffect(() => {
        if (session?.status !== 'InProgress' || timeRemaining == null) {
            return;
        }

        const interval = window.setInterval(() => {
            setTimeRemaining((current) => (current == null ? null : Math.max(0, current - 1)));
        }, 1000);

        return () => window.clearInterval(interval);
    }, [session?.status, session?.sessionId, timeRemaining]);

    useEffect(() => {
        if (!sessionId || timeRemaining == null || session?.status !== 'InProgress') {
            return;
        }

        if (lastPersistedTimeRef.current == null) {
            lastPersistedTimeRef.current = timeRemaining;
            return;
        }

        if (Math.abs(lastPersistedTimeRef.current - timeRemaining) < 15 && timeRemaining !== 0) {
            return;
        }

        lastPersistedTimeRef.current = timeRemaining;
        updateAnswersMutation.mutate({
            sessionId,
            data: {
                timeRemaining,
                answers: [],
            },
        });
    }, [session?.status, sessionId, timeRemaining, updateAnswersMutation]);

    useEffect(() => {
        if (!practice && session?.status === 'InProgress' && timeRemaining === 0) {
            navigate(`/app/sessions/${sessionId}/submit?auto=1`, { replace: true });
        }
    }, [practice, navigate, session?.status, sessionId, timeRemaining]);

    useEffect(() => {
        if (recorderErrorMessage) {
            message.error(recorderErrorMessage);
        }
    }, [recorderErrorMessage]);

    const beginRecording = useCallback(async (entry: SpeakingPromptEntry) => {
        setStartingMic(true);
        updateRecordingTargetQuestionId(entry.question.id);
        try {
            await startRecording({ maxDurationSeconds: getRecordingLimitSeconds(entry.partNumber) });
        } catch {
            // useSpeakingRecorder reports permission and device errors.
            updateRecordingTargetQuestionId(null);
        } finally {
            if (isMountedRef.current) setStartingMic(false);
        }
    }, [startRecording, updateRecordingTargetQuestionId]);

    const handlePlayPrompt = useCallback(async (entry: SpeakingPromptEntry, respond: boolean) => {
        const { id, content, promptVisemeTimeline, promptEstimatedDurationMs } = entry.question;
        setQueuedAutoRecordingQuestionId(respond ? id : null);
        const failed = () => {
            setQueuedAutoRecordingQuestionId(null);
            message.error('Không phát được câu hỏi. Kiểm tra giọng đọc tiếng Anh trên trình duyệt rồi thử lại.');
        };

        try {
            await playPrompt({
                questionId: id,
                text: content,
                visemeTimeline: promptVisemeTimeline?.map(cue => ({
                    code: cue.code as SpeakingVisemeCue['code'],
                    startMs: cue.startMs,
                    endMs: cue.endMs,
                })) ?? null,
                estimatedDurationMs: promptEstimatedDurationMs,
                onError: failed,
                onEnd: () => {
                    if (!respond || !isMountedRef.current || activeSessionIdRef.current !== sessionId) return;
                    setQueuedAutoRecordingQuestionId(null);
                    if (getPreparationLimitSeconds(entry) > 0) {
                        const now = Date.now();
                        setPrepStartedAtByQuestionId(current => ({ ...current, [id]: now }));
                    } else {
                        void beginRecording(entry);
                    }
                },
            });
        } catch {
            failed();
        }
    }, [beginRecording, playPrompt, sessionId]);

    const handleReplayPrompt = (entry: SpeakingPromptEntry) => handlePlayPrompt(entry, false);

    const handleBeginResponseTurn = async () => {
        if (!activePrompt || startingMic || isRecording || isTransitioning) return;
        if (practice) return beginRecording(activePrompt);
        if (!hasPreparationStarted) return handlePlayPrompt(activePrompt, true);
        if (preparationRemainingSeconds === 0) return beginRecording(activePrompt);
    };

    const handleStopRecording = useCallback(async () => {
        const targetQuestionId = recordingTargetQuestionIdRef.current ?? activeQuestionId;
        updateRecordingTargetQuestionId(targetQuestionId);
        await stopRecording();
    }, [activeQuestionId, stopRecording, updateRecordingTargetQuestionId]);

    const systemCheckReady = permissionState !== 'denied';

    const handleNextTransition = useCallback(() => {
        const turn = pendingTurn.current;
        if (!turn || turn.session !== activeSessionIdRef.current) return;
        pendingTurn.current = null;
        if (nextTimeoutRef.current !== null) window.clearTimeout(nextTimeoutRef.current);
        nextTimeoutRef.current = null;
        stopPromptPlayback();
        setIsTransitioning(false);
        setNextSeconds(0);

        const entries = promptEntriesRef.current;
        const nextId = getNextPromptQuestionId(entries, turn.from);
        const next = entries.find(entry => entry.question.id === nextId);
        if (next) {
            setSelectedQuestionId(next.question.id);
            void handlePlayPrompt(next, true);
        } else {
            navigate(`/app/sessions/${turn.session}/submit`);
        }
    }, [handlePlayPrompt, navigate, stopPromptPlayback]);

    const triggerNextPromptTransition = useCallback((from: string) => {
        const hasNext = !!getNextPromptQuestionId(promptEntriesRef.current, from);
        pendingTurn.current = { from, session: sessionId };
        setIsTransitioning(true);
        const phrases = hasNext ? TRANSITION_PHRASES : FINAL_PHRASES;
        void playPrompt({
            questionId: 'transition',
            text: phrases[Math.floor(Math.random() * phrases.length)],
        }).catch(() => { /* A missing transition voice must not block navigation. */ });

        if (!hasNext) return;
        const deadline = performance.now() + 3000;
        const tick = () => {
            const remaining = deadline - performance.now();
            if (remaining <= 0) {
                handleNextTransition();
                return;
            }
            const seconds = Math.ceil(remaining / 1000);
            setNextSeconds(seconds);
            nextTimeoutRef.current = window.setTimeout(tick, Math.ceil(remaining - (seconds - 1) * 1000));
        };
        tick();
    }, [handleNextTransition, playPrompt, sessionId]);

    const uploadRecording = useCallback(async (
        targetSessionId: string,
        targetQuestionId: string,
        recordingBlob: Blob,
        recordingDurationSeconds: number,
        mimeType?: string,
    ) => {
        markQuestionUploading(targetQuestionId);

        try {
            const uploadFile = new File(
                [recordingBlob],
                `speaking-${targetSessionId}-${targetQuestionId}.webm`,
                { type: mimeType || 'audio/webm' },
            );
            const audioUrl = await uploadToCloudinary(uploadFile, 'video');
            const fileSizeKB = Math.round(uploadFile.size / 1024);

            const result = await uploadSpeakingRecordingMutation.mutateAsync({
                sessionId: targetSessionId,
                data: {
                    speakingQuestionId: targetQuestionId,
                    durationSeconds: recordingDurationSeconds,
                    audioUrl,
                    fileSizeKB,
                },
            });

            if (!isMountedRef.current || targetSessionId !== activeSessionIdRef.current) {
                return;
            }

            setLocalDurationByQuestionId((current) => ({
                ...current,
                [targetQuestionId]: recordingDurationSeconds,
            }));

            setLocalTranscriptByQuestionId((current) => ({
                ...current,
                [targetQuestionId]: result.transcriptText ?? '',
            }));

            setLocalSpeakingAnalyticsByQuestionId((current) => ({
                ...current,
                [targetQuestionId]: result.speakingAnalytics,
            }));

            message.success('Đã lưu bản ghi âm Speaking thành công.');
            return true;
        } catch (error: unknown) {
            if (!isMountedRef.current || targetSessionId !== activeSessionIdRef.current) {
                return;
            }

            const apiMessage = typeof error === 'object' && error !== null && 'message' in error
                ? String((error as { message?: string }).message)
                : 'Không thể upload bản ghi âm Speaking.';
            message.error(apiMessage);
        } finally {
            if (isMountedRef.current && targetSessionId === activeSessionIdRef.current) {
                unmarkQuestionUploading(targetQuestionId);
            }
        }
    }, [
        markQuestionUploading,
        unmarkQuestionUploading,
        uploadSpeakingRecordingMutation,
    ]);

    useEffect(() => {
        if (practice || !lastRecording || isRecording) {
            return;
        }

        const targetQuestionId = recordingTargetQuestionIdRef.current ?? activeQuestionId;
        if (!targetQuestionId || lastHandledBlob.current === lastRecording.blob) return;
        lastHandledBlob.current = lastRecording.blob;

        void uploadRecording(
            sessionId,
            targetQuestionId,
            lastRecording.blob,
            lastRecording.durationSeconds,
            lastRecording.mimeType,
        );

        void triggerNextPromptTransition(targetQuestionId);
    }, [
        activeQuestionId,
        isRecording,
        lastRecording,
        practice,
        sessionId,
        triggerNextPromptTransition,
        uploadRecording,
    ]);

    useEffect(() => {
        return () => {
            pendingTurn.current = null;
            if (nextTimeoutRef.current !== null) {
                window.clearTimeout(nextTimeoutRef.current);
                nextTimeoutRef.current = null;
            }
            stopPromptPlaybackRef.current();
            void stopRecordingRef.current();
        };
    }, [sessionId]);

    useEffect(() => {
        if (practice || !activePrompt || !hasPreparationStarted || preparationRemainingSeconds > 0
            || session?.status !== 'InProgress' || timeRemaining === 0 || isTransitioning
            || isRecording || startingMic || isPromptPlaying || isPreparingPromptPlayback
            || queuedAutoRecordingQuestionId || uploadingQuestionIds.includes(activeQuestionId)) return;

        // Claim the timeout before requesting permission. Stopping or denying must not re-arm it.
        const key = sessionId + ':' + activeQuestionId;
        if (autoStarted.current.has(key)) return;
        autoStarted.current.add(key);
        void beginRecording(activePrompt);
    }, [practice, activePrompt, activeQuestionId, hasPreparationStarted, preparationRemainingSeconds,
        sessionId, session?.status, timeRemaining, isTransitioning, isRecording, startingMic,
        isPromptPlaying, isPreparingPromptPlayback, queuedAutoRecordingQuestionId,
        uploadingQuestionIds, beginRecording]);

    const draft = practice ? lastRecording : null;
    const leaveQuestion = async (nextId?: string | null) => {
        if (practice) {
            if (savingDraft.current || isRecording || startingMic) {
                message.info('Hãy đợi lưu xong hoặc dừng ghi âm trước khi chuyển câu.');
                return;
            }
            stopPromptPlayback();
            if (draft) {
                savingDraft.current = true;
                setSavingDraft(true);
                try {
                    const saved = await uploadRecording(sessionId, activeQuestionId,
                        draft.blob, draft.durationSeconds, draft.mimeType);
                    if (!saved) return;
                    discardRecording();
                } finally {
                    savingDraft.current = false;
                    setSavingDraft(false);
                }
            }
        }
        if (nextId) setSelectedQuestionId(nextId);
        else navigate(`/app/sessions/${sessionId}/submit`);
    };

    const activeCueCardDraft = (activePrompt ? cueCardDrafts[activePrompt.partId] : undefined) ?? '';
    const activeCueCardPoints = activePrompt ? normalizeCueCardPoints(activePrompt.question.cueCardPoints) : [];
    const activeTranscriptText = localTranscriptByQuestionId[activeQuestionId]
        || activeSavedAnswer?.transcriptText
        || '';
    const activeSpeakingAnalytics = localSpeakingAnalyticsByQuestionId[activeQuestionId]
        ?? activeSavedAnswer?.speakingAnalytics
        ?? null;
    const isUploadingActivePrompt = uploadingQuestionIds.includes(activeQuestionId) && !hasResolvedTranscriptOrAnalytics(activeQuestionId);
    const isExaminerLeadingActivePrompt = queuedAutoRecordingQuestionId === activeQuestionId;
    const isPreparationBlockingRecording = preparationLimitSeconds > 0 && hasPreparationStarted && preparationRemainingSeconds > 0;
    const isPreparationReadyToRecord = preparationLimitSeconds > 0 && hasPreparationStarted && preparationRemainingSeconds === 0;
    const timerText = formatSeconds(timeRemaining);

    return {
        session,
        isLoading,
        error,
        promptEntries,
        activePrompt,
        activeQuestionId,
        leaveQuestion,
        draft,
        isSavingDraft,
        lockedPart2QuestionIds,
        uploadingQuestionIds,
        hasPromptResponse,
        hasResolvedTranscriptOrAnalytics,
        cueCardDrafts,
        setCueCardDrafts,
        timeRemaining,
        timerText,
        isTransitioning,
        nextSeconds,
        handleNextTransition,
        audioLevel,
        promptAudioLevel,
        elapsedSeconds,
        isRecording,
        isPromptPlaying,
        isPreparingPromptPlayback,
        promptPlaybackQuestionId,
        activeViseme,
        promptPlaybackMode,
        stopPromptPlayback,
        handleReplayPrompt,
        handleBeginResponseTurn,
        handleStopRecording,
        systemCheckReady,
        startingMic,
        isUploadingActivePrompt,
        isExaminerLeadingActivePrompt,
        isPreparationBlockingRecording,
        isPreparationReadyToRecord,
        preparationLimitSeconds,
        hasPreparationStarted,
        preparationRemainingSeconds,
        activeCueCardPoints,
        activeCueCardDraft,
        activeTranscriptText,
        activeSpeakingAnalytics,
        activeSavedAnswer,
    };
};
