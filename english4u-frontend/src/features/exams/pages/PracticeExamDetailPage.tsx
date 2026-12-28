import { setSpeakingAttemptMode } from '@/features/exam-taking/utils/speakingAttemptMode';
import { useMemo, useState, type FC } from 'react';
import { ArrowLeftOutlined, CheckCircleFilled, ClockCircleOutlined, PlayCircleOutlined, ProfileOutlined } from '@ant-design/icons';
import { Button, Empty, message } from 'antd';
import { SkillPreparation } from '../components/SkillPreparation';
import { PracticeSkill, skillMeta } from '../components/PracticeSkills';
import { getDetailPrimarySkill as getPrimarySkill, getPrimarySectionStats } from '../utils/exam.utils';
import { useNavigate, useParams } from 'react-router-dom';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { PageLoadingState, PageErrorState } from '@/components';
import { usePracticeExamDetailQuery } from '@/features/exams/hooks/useExamQueries';
import { useStartPracticeSessionMutation } from '@/features/exam-taking';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { getSessionRunnerPath, isSupportedRunnerSkill } from '@/features/exam-taking';
import { ListeningAttemptModeModal } from '@/features/exam-taking';
import { setListeningAttemptMode, type ListeningAttemptMode } from '@/features/exam-taking';

const preparation: Record<string, string[]> = {
    LISTENING: ['Đeo tai nghe và kiểm tra âm lượng trước khi bắt đầu.', 'Đọc trước câu hỏi để biết thông tin cần nghe.'],
    SPEAKING: ['Chọn nơi yên tĩnh và cho phép trình duyệt dùng micro.', 'Ở Part 2, bạn có một phút để đọc thẻ chủ đề và ghi chú.'],
    READING: ['Xem số bài đọc để chia thời gian hợp lý.', 'Kiểm tra giới hạn số từ trước khi điền đáp án.'],
    WRITING: ['Đọc kỹ yêu cầu và dành vài phút lập dàn ý.', 'Chừa thời gian đọc lại bài và kiểm tra chính tả.'],
};

export const ClientPracticeExamPage: FC = () => {
    const navigate = useNavigate();
    const { examId = '' } = useParams();
    const { data: exam, isLoading, isError, refetch } = usePracticeExamDetailQuery(examId);
    const startSessionMutation = useStartPracticeSessionMutation();
    const [attemptModeModalOpen, setAttemptModeModalOpen] = useState(false);

    const sectionCards = useMemo(() => {
        if (!exam) {
            return [];
        }

        return [...exam.sections].sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0));
    }, [exam]);

    const primarySkill = exam ? getPrimarySkill(exam) : '';
    const supportsPracticeRunner = isSupportedRunnerSkill(primarySkill);
    const isListeningExam = primarySkill === 'LISTENING';
    const canChooseMode = isListeningExam || primarySkill === 'SPEAKING';
    const hasInProgress = exam?.currentUserStatus === 'InProgress' && Boolean(exam?.activeSessionId);
    const hasCompleted = exam?.currentUserStatus === 'Completed';

    const launchSession = (attemptMode?: ListeningAttemptMode, forceNew: boolean = false) => {
        if (!supportsPracticeRunner || !exam) {
            message.info('Kỹ năng này chưa hỗ trợ làm bài.');
            return;
        }

        startSessionMutation.mutate(
            forceNew ? { examId: exam.id, forceNew: true } : exam.id,
            {
                onSuccess: (result) => {
                    if (primarySkill === 'SPEAKING' && attemptMode) {
                        setSpeakingAttemptMode(result.sessionId, attemptMode);
                    } else if (isListeningExam && attemptMode) {
                        setListeningAttemptMode(result.sessionId, attemptMode);
                    }
                    navigate(getSessionRunnerPath(result.sessionId, result.skillType));
                },
            }
        );
    };

    if (isLoading) {
        return <PageLoadingState type="skeleton" rows={12} />;
    }

    if (isError) {
        return (
            <PageErrorState
                title="Không thể tải chi tiết đề thi"
                onRetry={() => refetch()}
                backUrl="/app/practice"
                backText="Quay lại thư viện đề"
            />
        );
    }

    if (!exam) {
        return <Empty className="py-16" image={APP_EMPTY_IMAGE} description="Đề thi này hiện không có trong kho đề.">
            <Button onClick={() => navigate('/app/practice')}>Quay lại kho đề</Button>
        </Empty>;
    }

    const theme = skillMeta(primarySkill);
    const description = exam.description?.trim();
    return (
        <div className="practice-page @container">
            <Button type="text" icon={<ArrowLeftOutlined />} className="mb-4" onClick={() => navigate('/app/practice')}>
                Quay lại kho đề
            </Button>
            <header className="practice-banner relative isolate overflow-hidden" style={{ background: theme.background }}>
                <div className="min-w-0 w-full @xl:w-[69%]">
                    <div className="mb-4 flex flex-wrap items-center gap-3 font-semibold @max-xl:pr-20">
                        <PracticeSkill value={primarySkill} />{exam.examType}
                        <span className="inline-flex items-center gap-2"><ClockCircleOutlined />
                            {exam.durationMinutes ? exam.durationMinutes + ' phút' : 'Không giới hạn'}
                        </span>
                    </div>
                    <h1 className="[overflow-wrap:anywhere]">{exam.title}</h1>
                    {description && !/^Generated from PDF upload/i.test(description) &&
                        <p className="max-w-prose whitespace-pre-line [overflow-wrap:anywhere]">{description}</p>}
                </div>
                <img className="absolute right-3 top-4 w-20 @xl:right-[4%] @xl:top-1/2 @xl:w-[23%] @xl:max-h-[85%] @xl:max-w-60 @xl:-translate-y-1/2" src={'/images/' + theme.art + '.svg'} alt="" />
            </header>
            <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1.5fr)_minmax(310px,1fr)]">
                <SkillPreparation key={exam.id + String(attemptModeModalOpen)} skill={primarySkill} exam={exam} />
                <section className="practice-panel min-w-0 @max-3xl:order-last">
                    <h2 className="flex items-center gap-2 text-xl font-bold"><ProfileOutlined style={{ color: theme.ink }} />Cấu trúc đề thi</h2>
                    {sectionCards.map(section => (
                        <div key={section.id} className="mt-5">
                            {section.title && section.title !== exam.title &&
                                <h3 className="mb-3 text-base font-semibold [overflow-wrap:anywhere]">{section.title}</h3>}
                            <dl className="divide-y divide-slate-200 border-y border-slate-200">
                                {getPrimarySectionStats(section).map(item => (
                                    <div key={item.label} className="flex justify-between gap-4 py-3.5">
                                        <dt className="text-slate-600">{item.label}</dt>
                                        <dd className="text-right font-bold tabular-nums">{item.value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    ))}
                    {!sectionCards.length && <p className="my-4">Chưa có thông tin về các phần thi.</p>}
                    <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm text-slate-600">
                        <span>Ngày tạo {formatDateTimeToMinute(exam.createdAt)}</span>
                        {(isListeningExam || primarySkill === 'READING') && exam.totalPoints != null &&
                            <span>Điểm tối đa <strong>{exam.totalPoints}</strong></span>}
                    </div>
                </section>
                <section className="practice-panel @3xl:col-start-2 @3xl:row-start-1 @3xl:row-span-2">
                    <h2 className="text-xl font-bold">{hasInProgress ? 'Bạn đang làm dở đề này' : 'Trước khi bắt đầu'}</h2>
                    <ul className="my-5 grid gap-4 text-[15px] leading-relaxed text-[#354e72]">
                        {preparation[primarySkill]?.map(tip => (
                            <li key={tip} className="flex items-start gap-3">
                                <CheckCircleFilled className="mt-1 text-emerald-700" />{tip}
                            </li>
                        ))}
                    </ul>
                    <div className="grid gap-3 border-t border-slate-200 pt-5">
                        <p className="text-sm text-slate-600">
                            {!supportsPracticeRunner ? 'Kỹ năng này chưa hỗ trợ làm bài.'
                                : hasInProgress ? 'Tiếp tục từ lần lưu gần nhất hoặc bắt đầu một lượt mới.'
                                : canChooseMode ? 'Ở bước tiếp theo, chọn Thi thử hoặc Luyện tập.'
                                : 'Đồng hồ bắt đầu chạy khi bạn vào làm bài.'}
                        </p>
                        {hasInProgress && <Button type="primary" size="large" icon={<PlayCircleOutlined />}
                            disabled={!supportsPracticeRunner || startSessionMutation.isPending}
                            onClick={() => navigate(getSessionRunnerPath(exam.activeSessionId!, primarySkill))}>
                            Tiếp tục làm bài
                        </Button>}
                        <Button style={hasInProgress || !supportsPracticeRunner ? undefined : { background: theme.ink }} type={hasInProgress ? 'default' : 'primary'} size="large"
                            icon={hasInProgress ? undefined : <PlayCircleOutlined />}
                            disabled={!supportsPracticeRunner} loading={startSessionMutation.isPending}
                            onClick={() => canChooseMode ? setAttemptModeModalOpen(true) : launchSession(undefined, hasInProgress)}>
                            {hasInProgress ? 'Làm bài mới' : hasCompleted ? 'Làm lại' : 'Bắt đầu thi'}
                        </Button>
                    </div>
                </section>
            </div>
            <ListeningAttemptModeModal
                speaking={primarySkill === 'SPEAKING'}
                open={attemptModeModalOpen}
                loading={startSessionMutation.isPending}
                onCancel={() => setAttemptModeModalOpen(false)}
                onSelectMode={(mode) => {
                    setAttemptModeModalOpen(false);
                    launchSession(mode, hasInProgress);
                }}
            />
        </div>
    );
};

export const PracticeExamDetailPage = ClientPracticeExamPage;
