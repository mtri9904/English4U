import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Progress, Tag, Typography } from 'antd';
import {
    ArrowRightOutlined,
    CheckCircleOutlined,
    EyeInvisibleOutlined,
    EyeOutlined,
    LoadingOutlined,
    PlayCircleOutlined,
    SoundOutlined,
    BulbOutlined,
} from '@ant-design/icons';
import { motion } from 'framer-motion';
import type {
    FirstAnswers,
    DictationExercise,
    DictationItem,
    SentenceEvaluation,
} from '../types/dictation.types';
import { CURATED_VOICES } from '../constants/dictation.constants';
import { useDictationAudio } from '../hooks/useDictationAudio';
import { cleanWord, dictationAccuracy, evaluateDictation } from '../utils/dictationDiff.utils';
import { DictationToolbar } from './DictationToolbar';
import { DictationClozeInput } from './DictationClozeInput';
import { DictationDiffView } from './DictationDiffView';
import { DictationParagraphAssembly } from './DictationParagraphAssembly';

const { Text } = Typography;

export interface DictationRunnerProps {
    exercise: DictationExercise;
    initialVoiceId?: string;
    onCheck: (answers: FirstAnswers) => void;
    onFinish: (evaluations: SentenceEvaluation[], userInputs: string[], answers: FirstAnswers) => void;
    onExit: () => void;
}

export const DictationRunner: React.FC<DictationRunnerProps> = ({
    exercise,
    initialVoiceId = 'en-US-JennyNeural',
    onFinish,
    onCheck,
    onExit,
}) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [inputs, setInputs] = useState<string[]>(() =>
        exercise.items.map(() => '')
    );
    const [evaluations, setEvaluations] = useState<Array<SentenceEvaluation | null>>(() =>
        exercise.items.map(() => null)
    );
    const [isChecked, setIsChecked] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);
    const [clozeInputs, setClozeInputs] = useState<Record<number, Record<number, string>>>({});

    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const {
        selectedVoiceId,
        setSelectedVoiceId,
        rate,
        setRate,
        isPlaying,
        isLoadingAudio,
        speak,
        preload,
        stop,
    } = useDictationAudio(initialVoiceId);

    useEffect(() => {
        if (initialVoiceId) {
            setSelectedVoiceId(initialVoiceId);
        }
    }, [initialVoiceId, setSelectedVoiceId]);

    const currentItem: DictationItem | undefined = exercise.items[currentIndex];
    const isLast = currentIndex === exercise.items.length - 1;

    const currentVoice = useMemo(
        () => CURATED_VOICES.find((v) => v.id === selectedVoiceId) ?? CURATED_VOICES[0],
        [selectedVoiceId]
    );

    // Cleanup on unmount (e.g. user clicks Exit)
    useEffect(() => {
        return () => {
            stop();
        };
    }, [stop]);

    // Reset state & focus on index change (no auto-play; only plays when user clicks Play)
    useEffect(() => {
        if (!currentItem) return;
        setIsChecked(false);
        setShowTranslation(false);

        const timer = setTimeout(() => {
            textareaRef.current?.focus();
        }, 100);

        return () => clearTimeout(timer);
    }, [currentIndex, currentItem]);

    useEffect(() => {
        if (currentItem) preload(currentItem.sentence, exercise.items[currentIndex + 1]?.sentence);
    }, [currentIndex, currentItem, exercise.items, preload]);

    const answerAt = (index: number) => {
        const tokens = exercise.items[index].clozeTokens;
        if (exercise.format !== 'cloze' || !tokens) return inputs[index] || '';
        return tokens.map((t, idx) => t.isMasked ? clozeInputs[index]?.[idx] || '' : t.word).join(' ');
    };

    const invalidateAnswer = () => {
        if (evaluations[currentIndex]) {
            setEvaluations(prev => prev.map((ev, i) => i === currentIndex ? null : ev));
        }
        setIsChecked(false);
    };

    const firstAnswers = useRef<FirstAnswers>({});
    const snapshot = (index: number) => {
        const tokens = exercise.items[index].clozeTokens;
        const words = exercise.format === 'cloze' && tokens
            ? tokens.flatMap((t, k) => t.isMasked ? [clozeInputs[index]?.[k] || ''] : [])
            : [answerAt(index)];
        return { words, voice: selectedVoiceId };
    };
    const evaluate = (index: number): SentenceEvaluation => {
        const item = exercise.items[index];
        if (exercise.format !== 'cloze' || !item.clozeTokens)
            return evaluateDictation(answerAt(index), item.sentence, item.blindSpots);
        const tokens = item.clozeTokens.flatMap((t, k) => {
            if (!t.isMasked) return [];
            const word = clozeInputs[index]?.[k]?.trim() || '';
            const status = !cleanWord(word) ? 'missing' : cleanWord(word) === cleanWord(t.word) ? 'correct' : 'incorrect';
            return [{ id: String(k), word, status, targetWord: t.word } as const];
        });
        const correctCount = tokens.filter(t => t.status === 'correct').length;
        const incorrectCount = tokens.length - correctCount;
        return { tokens, correctCount, incorrectCount, totalTargetWords: tokens.length, blindSpotMissCount: 0,
            accuracyPercent: dictationAccuracy(correctCount, incorrectCount), isComplete: incorrectCount === 0 };
    };

    const handleCheck = () => {
        if (!currentItem) return;
        if (!firstAnswers.current[currentIndex]) {
            const answer = snapshot(currentIndex);
            firstAnswers.current[currentIndex] = answer;
            onCheck({ [currentIndex]: answer });
        }
        const evaluation = evaluate(currentIndex);
        const nextEvals = [...evaluations];
        nextEvals[currentIndex] = evaluation;
        setEvaluations(nextEvals);
        setIsChecked(true);
    };

    // Handle Next or Complete
    const handleNext = () => {
        if (!isChecked) {
            handleCheck();
            return;
        }

        if (isLast) {
            const answers = exercise.items.map((_, i) => answerAt(i));
            const finalEvals = evaluations.map((ev, idx) => ev ?? evaluate(idx));
            const first = exercise.items.map((_, i) => firstAnswers.current[i] ?? snapshot(i));
            onFinish(finalEvals, answers, Object.fromEntries(first.entries()));
        } else {
            setCurrentIndex((prev) => prev + 1);
        }
    };

    const handleNextRef = useRef(handleNext);
    handleNextRef.current = handleNext;

    // Hotkey listener (Ctrl+Space: Play/Replay, Enter: Check/Next)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.isComposing || e.defaultPrevented) return;
            if (e.key === 'Enter' && !e.shiftKey && (e.ctrlKey || e.metaKey || e.target === textareaRef.current)) {
                e.preventDefault();
                handleNextRef.current();
            } else if ((e.ctrlKey || e.altKey) && e.code === 'Space') {
                e.preventDefault();
                if (currentItem) {
                    speak(currentItem.sentence);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentItem, isChecked, speak]);

    const handleVoiceSelect = (voiceId: string) => {
        setSelectedVoiceId(voiceId);
    };

    const handleClozeChange = (tokenIndex: number, value: string) => {
        setClozeInputs((prev) => ({
            ...prev,
            [currentIndex]: {
                ...(prev[currentIndex] || {}),
                [tokenIndex]: value,
            },
        }));
        invalidateAnswer();
    };

    const currentEval = evaluations[currentIndex];

    return (
        <div style={{ maxWidth: 1220, margin: '0 auto', width: '100%', padding: '6px 0 32px' }}>
            {/* Top Toolbar */}
            <DictationToolbar
                title={exercise.title}
                format={exercise.format}
                currentIndex={currentIndex}
                totalItems={exercise.items.length}
                rate={rate}
                onRateChange={setRate}
                currentVoice={currentVoice}
                onVoiceSelect={handleVoiceSelect}
                onExit={() => {
                    stop();
                    onExit();
                }}
                fullParagraph={exercise.fullParagraph}
                onPlayFullParagraph={() => exercise.fullParagraph && speak(exercise.fullParagraph)}
            />

            {/* Progress Bar */}
            <Progress
                percent={Math.round(((currentIndex + (isChecked ? 1 : 0)) / exercise.items.length) * 100)}
                strokeColor="#4f46e5"
                showInfo={false}
                style={{ marginBottom: 16 }}
            />

            {/* Paragraph Navigation Chunks (If paragraph mode) */}
            {exercise.format === 'paragraph' && (
                <div
                    style={{
                        display: 'flex',
                        gap: 8,
                        overflowX: 'auto',
                        paddingBottom: 8,
                        marginBottom: 16,
                    }}
                >
                    {exercise.items.map((it, idx) => {
                        const isDone = evaluations[idx] != null;
                        const isCurrent = idx === currentIndex;
                        return (
                            <button
                                key={it.id}
                                type="button"
                                onClick={() => setCurrentIndex(idx)}
                                style={{
                                    border: isCurrent ? '2px solid #4f46e5' : '1px solid #e2e8f0',
                                    background: isCurrent ? '#ede9fe' : isDone ? '#f0fdf4' : '#fff',
                                    color: isCurrent ? '#4f46e5' : isDone ? '#16a34a' : '#64748b',
                                    fontWeight: 700,
                                    fontSize: 12,
                                    padding: '6px 14px',
                                    borderRadius: 999,
                                    cursor: 'pointer',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                }}
                            >
                                {isDone && <CheckCircleOutlined />}
                                <span>Câu {idx + 1}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Main Interactive Practice Box */}
            <Card
                style={{
                    borderRadius: 24,
                    boxShadow: '0 12px 35px rgba(15, 23, 42, 0.06)',
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    marginBottom: 20,
                }}
                styles={{ body: { padding: '28px 32px' } }}
            >
                {/* Audio Trigger Row */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 16,
                        marginBottom: 28,
                    }}
                >
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                        <Button
                            type="primary"
                            shape="circle"
                            size="large"
                            aria-label={isLoadingAudio ? 'Đang tải câu nghe' : 'Phát câu nghe'}
                            aria-busy={isLoadingAudio}
                            onClick={() => currentItem && speak(currentItem.sentence)}
                            disabled={isLoadingAudio}
                            style={{
                                width: 72,
                                height: 72,
                                fontSize: 30,
                                background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                                border: 'none',
                                boxShadow: '0 8px 24px rgba(79, 70, 229, 0.35)',
                                padding: 0,
                                color: '#fff',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            {isLoadingAudio ? <LoadingOutlined style={{ display: 'flex', lineHeight: 1 }} /> :
                                isPlaying ? <SoundOutlined /> : <PlayCircleOutlined />}
                        </Button>
                    </motion.div>
                </div>

                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                    {isLoadingAudio ? (
                        <Text style={{ fontSize: 13, color: '#4f46e5', fontWeight: 600 }}>
                            Đang tải câu nghe ({currentVoice.name})...
                        </Text>
                    ) : (
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            Bấm nút <strong>Play</strong> ở trên hoặc nhấn <strong>Ctrl + Space</strong> để nghe • Nhấn <strong>Enter</strong> để kiểm tra
                        </Text>
                    )}
                </div>

                {/* Input Mode: Sentences / Paragraph (Full Dictation) */}
                {exercise.format !== 'cloze' && (
                    <div style={{ marginBottom: 20 }}>
                        <textarea
                            ref={textareaRef}
                            maxLength={3000}
                            value={inputs[currentIndex] || ''}
                            onChange={(e) => {
                                const nextInputs = [...inputs];
                                nextInputs[currentIndex] = e.target.value;
                                setInputs(nextInputs);
                                invalidateAnswer();
                            }}
                            placeholder="Nghe và gõ lại chính xác những gì bạn nghe được ở đây..."
                            rows={3}
                            style={{
                                width: '100%',
                                padding: '16px 20px',
                                borderRadius: 16,
                                border: isChecked
                                    ? (currentEval?.accuracyPercent ?? 0) >= 80
                                        ? '2px solid #10b981'
                                        : '2px solid #f59e0b'
                                    : '1.5px solid #cbd5e1',
                                fontSize: 17,
                                lineHeight: 1.6,
                                outline: 'none',
                                fontFamily: 'inherit',
                                resize: 'none',
                                transition: 'all 0.2s ease',
                                background: '#f8fafc',
                                color: '#1e293b',
                            }}
                        />
                    </div>
                )}

                {/* Input Mode: Cloze (Audio Cloze Test) */}
                {exercise.format === 'cloze' && currentItem?.clozeTokens && (
                    <DictationClozeInput
                        tokens={currentItem.clozeTokens}
                        inputs={clozeInputs[currentIndex] || {}}
                        onChange={handleClozeChange}
                        isChecked={isChecked}
                    />
                )}

                {/* 3-Color Realtime Checked Diff Preview */}
                <DictationDiffView
                    isChecked={isChecked}
                    evaluation={currentEval}
                    targetSentence={currentItem?.sentence}
                />

                {/* Translation & Focus Word Helper */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12,
                        marginBottom: 20,
                    }}
                >
                    <Button
                        type="dashed"
                        size="small"
                        icon={showTranslation ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                        onClick={() => setShowTranslation(!showTranslation)}
                        style={{ borderRadius: 8 }}
                    >
                        {showTranslation ? 'Ẩn nghĩa tiếng Việt' : 'Xem nghĩa tiếng Việt'}
                    </Button>

                    {currentItem?.focusWord && (
                        <Tag color="indigo" style={{ borderRadius: 8, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <BulbOutlined style={{ color: '#eab308' }} />
                            <span>
                                Từ khóa: <strong>{currentItem.focusWord}</strong>
                                {currentItem.focusWordDefinition && ` – ${currentItem.focusWordDefinition}`}
                            </span>
                        </Tag>
                    )}
                </div>

                {showTranslation && currentItem && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        style={{
                            padding: '12px 16px',
                            background: '#eff6ff',
                            borderRadius: 12,
                            color: '#1e40af',
                            marginBottom: 20,
                            fontSize: 14,
                        }}
                    >
                        🇻🇳 <strong>Dịch nghĩa:</strong> {currentItem.translation}
                    </motion.div>
                )}

                {/* Bottom Action Bar */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                    {!isChecked ? (
                        <Button
                            type="primary"
                            size="large"
                            onClick={handleCheck}
                            style={{
                                borderRadius: 12,
                                minWidth: 140,
                                fontWeight: 700,
                                background: '#4f46e5',
                            }}
                        >
                            Kiểm tra (Enter)
                        </Button>
                    ) : (
                        <Button
                            type="primary"
                            size="large"
                            icon={<ArrowRightOutlined />}
                            onClick={handleNext}
                            style={{
                                borderRadius: 12,
                                minWidth: 150,
                                fontWeight: 700,
                                background: '#10b981',
                                borderColor: '#10b981',
                            }}
                        >
                            {isLast ? 'Hoàn thành bài tập' : 'Câu tiếp theo'}
                        </Button>
                    )}
                </div>
            </Card>

            {/* Paragraph Assembly View (If in paragraph mode) */}
            {exercise.format === 'paragraph' && (
                <DictationParagraphAssembly
                    items={exercise.items}
                    currentIndex={currentIndex}
                    evaluations={evaluations}
                    inputs={inputs}
                />
            )}
        </div>
    );
};
