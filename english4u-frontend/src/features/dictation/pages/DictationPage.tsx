import { ArrowLeftOutlined } from '@ant-design/icons';
import { userKeys } from '@/features/students/hooks/useStudentQueries';
import React, { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DictationProgressPanel } from '../components/DictationProgressPanel';
import { Spin, message, Alert, Button } from 'antd';
import { cleanWord } from '../utils/dictationDiff.utils';
import { motion, AnimatePresence } from 'framer-motion';
import { DictationSetupCard } from '../components/DictationSetupCard';
import { ReviewAddToFlashcard } from '@/features/exam-taking/components/ReviewAddToFlashcard';
import { DictationRunner } from '../components/DictationRunner';
import { DictationSummaryCard } from '../components/DictationSummaryCard';
import { dictationService } from '../services/dictation.service';
import type {
    FirstAnswers,
    DictationExercise,
    DictationGenerateRequest,
    SentenceEvaluation,
} from '../types/dictation.types';

export const DictationPage: React.FC = () => {
    const [stage, setStage] = useState<'setup' | 'runner' | 'summary'>('setup');
    const [exercise, setExercise] = useState<DictationExercise | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [chosenVoiceId, setChosenVoiceId] = useState<string>('en-US-JennyNeural');
    const [evaluations, setEvaluations] = useState<SentenceEvaluation[]>([]);
    const [userInputs, setUserInputs] = useState<string[]>([]);

    const queryClient = useQueryClient();
    const pending = useRef(Promise.resolve());
    const completed = useRef(false);
    const save = useMutation({
        mutationFn: async ({ id, answers }: { id: string; answers: FirstAnswers }) => {
            await pending.current;
            return dictationService.save(id, answers, true);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: userKeys.profile });
            queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
            queryClient.invalidateQueries({ queryKey: ['dictation-progress'] });
        },
    });

    const check = (answers: FirstAnswers) => {
        const id = exercise?.attemptId;
        if (!id || completed.current) return;
        // Finish resends all first answers if an individual check was interrupted.
        pending.current = pending.current.then(async () => {
            await dictationService.save(id, answers, false);
        }).catch(() => undefined);
    };

    const handleStartGenerate = async (request: DictationGenerateRequest, voiceId: string, reviewWords?: string[]) => {
        completed.current = false;
        save.reset();
        setIsLoading(true);
        setChosenVoiceId(voiceId);

        try {
            const data = await dictationService.generateExercise(request);
            if (reviewWords) {
                const words = new Set(data.items.flatMap(item => item.sentence.split(/\s+/).map(cleanWord)));
                const missing = reviewWords.filter(word => !words.has(word));
                if (missing.length === reviewWords.length) {
                    message.warning('Chưa tạo được bài chứa từ cần ôn. Hãy thử lại sau.');
                    return;
                }
                if (missing.length) message.info('Bài này chưa có các từ ' + missing.join(', '));
            }
            setExercise(data);
            setStage('runner');
        } catch (error) {
            if (reviewWords) {
                message.warning('Chưa tạo được bài ôn từ. Hãy thử lại sau.');
                return;
            }
            console.error('Failed to generate dictation:', error);
            message.error('Không thể kết nối máy chủ AI. Đang khởi tạo bài mẫu offline...');
            // In case of complete network cut, provide offline fallback
            const fallback: DictationExercise = {
                format: 'sentences',
                topic: request.topic,
                level: request.level,
                title: 'Luyện nghe chép chính tả hàng ngày',
                items: [
                    {
                        id: 1,
                        sentence: 'She decided to apply for a scholarship to study environmental science abroad.',
                        translation: 'Cô ấy quyết định nộp hồ sơ xin học bổng để đi du học ngành khoa học môi trường.',
                        blindSpots: ['to', 'for', 'a'],
                        focusWord: 'scholarship',
                        focusWordDefinition: 'Học bổng tài trợ',
                    },
                    {
                        id: 2,
                        sentence: 'The research project will provide valuable insights into renewable energy solutions.',
                        translation: 'Dự án nghiên cứu này sẽ cung cấp những góc nhìn giá trị về các giải pháp năng lượng tái tạo.',
                        blindSpots: ['the', 'into'],
                        focusWord: 'renewable energy',
                        focusWordDefinition: 'Năng lượng tái tạo',
                    },
                    {
                        id: 3,
                        sentence: 'Effective communication is essential for teamwork in the modern workplace.',
                        translation: 'Giao tiếp hiệu quả là điều cốt lõi cho làm việc nhóm tại môi trường làm việc hiện đại.',
                        blindSpots: ['is', 'for', 'in', 'the'],
                        focusWord: 'communication',
                        focusWordDefinition: 'Kỹ năng giao tiếp',
                    },
                ],
            };
            setExercise(fallback);
            setStage('runner');
        } finally {
            setIsLoading(false);
        }
    };

    const handleRunnerFinish = (results: SentenceEvaluation[], inputs: string[], answers: FirstAnswers) => {
        if (exercise?.attemptId && !completed.current) {
            completed.current = true;
            save.mutate({ id: exercise.attemptId, answers });
        }
        setEvaluations(results);
        setUserInputs(inputs);
        setStage('summary');
    };

    const handleRetry = () => {
        save.reset();
        setEvaluations([]);
        setUserInputs([]);
        setStage('runner');
    };

    const handleNewExercise = () => {
        setExercise(null);
        setEvaluations([]);
        setUserInputs([]);
        setStage('setup');
    };

    return (
        <div className="practice-page">
            <Spin spinning={isLoading} tip="AI đang tổng hợp và sinh ngữ cảnh bài nghe tự nhiên..." size="large">
                <AnimatePresence mode="wait">
                    {stage === 'setup' && (
                        <motion.div
                            key="setup"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            transition={{ duration: 0.2 }}
                        >
                            <DictationSetupCard onStart={handleStartGenerate} isLoading={isLoading}>
                                <DictationProgressPanel onPractice={words => handleStartGenerate({
                                    format: 'sentences', level: 'medium', count: Math.max(3, words.length),
                                    topic: 'Use each of these exact words at least once in natural sentences: ' + words.join(', '),
                                }, chosenVoiceId, words)} />
                            </DictationSetupCard>
                        </motion.div>
                    )}

                    {stage === 'runner' && exercise && (
                        <motion.div
                            key="runner"
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <DictationRunner
                                exercise={exercise}
                                initialVoiceId={chosenVoiceId}
                                onCheck={check}
                                onFinish={handleRunnerFinish}
                                onExit={() => setStage('setup')}
                            />
                        </motion.div>
                    )}

                    {stage === 'summary' && exercise && (
                        <motion.div
                            key="summary"
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <Button icon={<ArrowLeftOutlined />} disabled={save.isPending}
                                onClick={handleNewExercise} style={{ marginBottom: 16 }}>
                                Quay lại Chép chính tả
                            </Button>
                            <motion.div key={save.status} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2 }} style={{ marginBottom: 16 }} aria-live="polite">
                                {save.isPending ? <Spin tip="Đang lưu kết quả"><div style={{ height: 70 }} /></Spin>
                                    : save.isError ? <Alert type="warning" showIcon message="Chưa lưu được kết quả và XP."
                                        action={<Button onClick={() => save.variables && save.mutate(save.variables)}>Thử lại</Button>} />
                                    : save.data?.empty ? <Alert type="info" message="Bài bỏ trống không tính XP hoặc lưu lịch sử." />
                                    : save.data && !save.data.alreadySaved ? <Alert type="success" showIcon
                                        message={<strong>+{save.data.xp} XP · Lần đầu đạt {save.data.accuracy}%</strong>}
                                        description={<>
                                            {save.data.practiceXp} XP luyện câu · {save.data.bonusXp} XP thưởng
                                            {save.data.earned?.map(g => <div key={g.id}>{g.title} {g.reward > 0 && '(+' + g.reward + ' XP)'}</div>)}
                                        </>} />
                                    : <Alert type="info" message={exercise.attemptId
                                        ? 'Bài này đã được ghi nhận. Luyện lại không cộng thêm XP.'
                                        : 'Bài ngoại tuyến không lưu lịch sử hoặc cộng XP.'} />}
                            </motion.div>
                            <DictationSummaryCard
                                exercise={exercise}
                                evaluations={evaluations}
                                userInputs={userInputs}
                                saving={save.isPending}
                                onRetry={handleRetry}
                                onNewExercise={handleNewExercise}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </Spin>
            <ReviewAddToFlashcard key={stage} selectionScope="[data-dictation-word]" />
        </div>
    );
};

export default DictationPage;

