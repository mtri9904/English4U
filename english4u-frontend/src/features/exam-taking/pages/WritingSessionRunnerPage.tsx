import { isAxiosError } from 'axios';
import { useAnswerAutosave } from '../hooks/useAnswerAutosave';
import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { Alert, Button, Card, Empty, Space } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import {
    usePracticeSessionQuery,
} from '@/features/exam-taking/hooks/useSessionQueries';
import { getSessionRunnerPath, isWritingSkill } from '../utils/sessionRouting.utils';
import { writingRunnerStyles } from '../components/writing/writingRunner.styles';
import { buildInitialWritingAnswers } from '../components/writing/writingRunner.utils';
import { WritingTaskBody } from '../components/writing/WritingTaskBody';
import { WritingRunnerHeaderToolbar } from '../components/writing/WritingRunnerHeaderToolbar';
import { WritingTaskSwitcherBar } from '../components/writing/WritingTaskSwitcherBar';

export const ClientWritingSessionPage: FC = () => {
    const navigate = useNavigate();
    const { sessionId = '' } = useParams();
    const { data: session, isLoading, error, refetch } = usePracticeSessionQuery(sessionId);
    const { state: saveState, queueAnswer, flushAnswers, autosaveLabel, isPending } =
        useAnswerAutosave(sessionId, session, 'writingTaskId');

    const [answerMap, setAnswerMap] = useState<Record<string, string>>({});
    const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
    const [activeTaskIndex, setActiveTaskIndex] = useState(0);
    const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
    const hasRedirectedOnTimeoutRef = useRef(false);

    useEffect(() => {
        if (!session || saveState.initialized) return;
        saveState.initialized = true;
        hasRedirectedOnTimeoutRef.current = false;
        setAnswerMap({ ...buildInitialWritingAnswers(session), ...saveState.dirty });
        setTimeRemaining(session.timeRemaining ?? null);
        saveState.timer = session.timeRemaining ?? null;
        saveState.saved = session.timeRemaining ?? null;
    }, [session]);

    useEffect(() => {
        setHeaderSlot(document.getElementById('client-page-header-slot'));
    }, []);

    useEffect(() => {
        saveState.timer = timeRemaining;
    }, [timeRemaining]);

    const writingTasks = useMemo(() => {
        if (!session) {
            return [];
        }

        return session.exam.sections
            .filter((section) => section.skillType.trim().toUpperCase() === 'WRITING')
            .flatMap((section) => section.writingTasks)
            .sort((left, right) => (left.taskNumber ?? 0) - (right.taskNumber ?? 0));
    }, [session]);

    useEffect(() => {
        setActiveTaskIndex((current) => {
            if (writingTasks.length === 0) {
                return 0;
            }

            return Math.min(current, writingTasks.length - 1);
        });
    }, [writingTasks.length]);

    useEffect(() => {
        if (!session || session.status !== 'InProgress' || timeRemaining == null) {
            return;
        }

        const interval = window.setInterval(() => {
            setTimeRemaining((current) => {
                if (current == null) {
                    return current;
                }

                const nextValue = Math.max(0, current - 1);
                return nextValue;
            });
        }, 1000);

        return () => window.clearInterval(interval);
    }, [session, session?.status, timeRemaining, navigate, sessionId, flushAnswers]);

    useEffect(() => {
        if (session?.status !== 'InProgress' || timeRemaining !== 0) return;
        const submit = async () => {
            if (hasRedirectedOnTimeoutRef.current) return;
            hasRedirectedOnTimeoutRef.current = true;
            if (await flushAnswers()) {
                if (saveState.mounted) navigate(`/app/sessions/${sessionId}/submit?auto=1`, { replace: true });
            } else hasRedirectedOnTimeoutRef.current = false;
        };
        void submit();
        const retry = window.setInterval(submit, 15000);
        return () => window.clearInterval(retry);
    }, [session?.status, sessionId, timeRemaining, flushAnswers, navigate, saveState]);

    const handleAnswerChange = (writingTaskId: string, nextValue: string) => {
        setAnswerMap((current) => ({ ...current, [writingTaskId]: nextValue }));
        queueAnswer(writingTaskId, nextValue);
    };

    const handleTaskChange = (index: number) => {
        setActiveTaskIndex(index);
        window.requestAnimationFrame(() => {
            document.getElementById('runner-active-section')?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
            });
        });
    };

    const handleFinish = async () => {
        if (!sessionId) {
            return;
        }

        if (!await flushAnswers() || !saveState.mounted) return;
        navigate(`/app/sessions/${sessionId}/submit?auto=1`);
    };

    if (isLoading) {
        return <PageLoadingState type="spin" tip="Đang tải phiên thi Writing..." />;
    }

    if (!session) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(75vh)', width: '100%' }}>
                <PageErrorState
                    title={isAxiosError(error) && error.response?.status === 404
                        ? 'Không tìm thấy phiên làm bài' : 'Chưa tải được phiên làm bài'}
                    onRetry={() => refetch()}
                    backUrl="/app/my-exams"
                    backText="Quay về Bài thi của tôi"
                />
            </div>
        );
    }

    if (!isWritingSkill(session.skillType)) {
        navigate(getSessionRunnerPath(session.sessionId, session.skillType), { replace: true });
        return null;
    }

    if (session.status !== 'InProgress') {
        return (
            <Card style={{ borderRadius: 24 }}>
                <Space direction="vertical" size={16}>
                    <Alert
                        type="success"
                        showIcon
                        message="Session này đã được nộp."
                        description="Bạn có thể mở trang kết quả để xem điểm Writing và feedback AI."
                    />
                    <Button type="primary" onClick={() => navigate(`/app/sessions/${sessionId}/submit`)}>
                        Xem trang nộp bài
                    </Button>
                </Space>
            </Card>
        );
    }

    const activeTask = writingTasks[activeTaskIndex];
    const timerText =
        timeRemaining == null
            ? 'Không giới hạn'
            : `${Math.floor(timeRemaining / 60)}:${String(timeRemaining % 60).padStart(2, '0')}`;

    return (
        <>
            <WritingRunnerHeaderToolbar
                headerSlot={headerSlot}
                examTitle={session.examTitle}
                skillType={session.skillType}
                timerText={timerText}
                autosaveLabel={autosaveLabel}
                isPending={isPending}
                onBack={() => navigate('/app/my-exams')}
                onFinish={handleFinish}
            />

            <div style={{ width: '100%', padding: '8px 8px 46px' }}>
                <style>{writingRunnerStyles}</style>

                {activeTask ? (
                    <WritingTaskBody
                        task={activeTask}
                        activeTaskIndex={activeTaskIndex}
                        value={answerMap[activeTask.id] ?? ''}
                        onChange={(nextValue) => handleAnswerChange(activeTask.id, nextValue)}
                    />
                ) : (
                    <Card style={{ borderRadius: 22, textAlign: 'center' }}>
                        <Empty image={APP_EMPTY_IMAGE} imageStyle={{ height: 88 }} description="Đề này chưa có Writing Task." />
                    </Card>
                )}

                <WritingTaskSwitcherBar
                    writingTasks={writingTasks}
                    activeTaskIndex={activeTaskIndex}
                    onTaskChange={handleTaskChange}
                />
            </div>
        </>
    );
};

export const WritingSessionPage = ClientWritingSessionPage;
