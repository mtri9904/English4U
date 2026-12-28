import { Button, Empty, Progress, Select, Tag, message } from 'antd';
import { BookOutlined, CheckCircleOutlined, ClockCircleOutlined, FieldTimeOutlined, ReloadOutlined, TrophyOutlined } from '@ant-design/icons';
import { AppPagination } from '@/components/AppPagination';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { useState } from 'react';
import { setSpeakingAttemptMode } from '@/features/exam-taking/utils/speakingAttemptMode';
import { skillMeta, PracticeSkills } from '../components/PracticeSkills';
import { formatSkillLabel, getSessionBandScore, normalizeSkillToken as normalizeSkill } from '../utils/exam.utils';
import { useNavigate } from 'react-router-dom';
import { useUrlFilters } from '@/shared/hooks';
import { PageLoadingState, PageErrorState } from '@/components';
import { useMyPracticeSessionsQuery, useStartPracticeSessionMutation } from '@/features/exam-taking';
import { useMyPracticeStatsQuery } from '../hooks/useExamQueries';
import { getSessionRunnerPath } from '@/features/exam-taking';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { ListeningAttemptModeModal } from '@/features/exam-taking';
import { setListeningAttemptMode, type ListeningAttemptMode } from '@/features/exam-taking';
import {
    EXAM_SESSION_STATUS_COLOR_MAP as statusColorMap,
    EXAM_SESSION_STATUS_LABEL_MAP as statusLabelMap,
    EXAM_STATUS_FILTER_OPTIONS as statusFilterOptions,
} from '../constants/exam.constants';

const formatSeconds = (value?: number | null) => {
    if (value == null) {
        return 'Không giới hạn';
    }

    const total = Math.max(0, value);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

interface MyExamsUrlFilters {
    skill: string;
    status: string;
    page: number;
}

const DEFAULT_MY_EXAMS_FILTERS: MyExamsUrlFilters = {
    skill: 'ALL',
    status: 'ALL',
    page: 1,
};

export const ClientMyExamsPage = () => {
    const navigate = useNavigate();
    const {
        filters,
        setFilter,
        resetFilters,
    } = useUrlFilters<MyExamsUrlFilters>({
        defaultValues: DEFAULT_MY_EXAMS_FILTERS,
        pageKey: 'page',
    });

    const pageSize = 8;
    const [pendingAttempt, setPendingAttempt] = useState<{ examId: string; speaking: boolean } | null>(null);

    const { data: pagedData, isLoading, isError, refetch } = useMyPracticeSessionsQuery({
        skill: filters.skill !== 'ALL' ? filters.skill : undefined,
        status: filters.status !== 'ALL' ? filters.status : undefined,
        pageNumber: filters.page,
        pageSize,
    });
    const { data: practiceStats, isLoading: isPracticeStatsLoading } = useMyPracticeStatsQuery();
    const startSessionMutation = useStartPracticeSessionMutation();
    const sessions = pagedData?.items ?? [];
    const totalCount = pagedData?.totalCount ?? 0;
    const filtered = filters.skill !== 'ALL' || filters.status !== 'ALL';
    const stats = [
        { label: 'Đề đã luyện', icon: BookOutlined, value: practiceStats?.totalSessions },
        { label: 'Đang làm', icon: FieldTimeOutlined, value: practiceStats?.inProgressCount },
        { label: 'Hoàn thành', icon: CheckCircleOutlined, value: practiceStats?.completedCount },
        { label: 'Band trung bình', icon: TrophyOutlined, value: practiceStats?.averageScore?.toFixed(1) },
    ];

    const handleStartNewAttempt = (examId: string, attemptMode?: ListeningAttemptMode) => {
        startSessionMutation.mutate(
            { examId, forceNew: true },
            {
                onSuccess: (result) => {
                    if (attemptMode) {
                        if (normalizeSkill(result.skillType) === 'SPEAKING') setSpeakingAttemptMode(result.sessionId, attemptMode);
                        else setListeningAttemptMode(result.sessionId, attemptMode);
                    }
                    message.success('Đã tạo lượt làm bài mới.');
                    navigate(getSessionRunnerPath(result.sessionId, result.skillType));
                },
            },
        );
    };

    return (
        <div className="practice-page @container">
            <header className="mb-6 overflow-hidden rounded-[20px] border border-[#d9e5f6] bg-white">
                <div className="practice-banner relative isolate !mb-0 !rounded-none">
                    <div>
                        <h1>Bài thi của tôi</h1>
                        <Button className="mt-4" size="large" icon={<BookOutlined />} onClick={() => navigate('/app/practice')}>
                            Mở kho đề
                        </Button>
                    </div>
                    <img src="/images/practice-books.svg" alt="" className="absolute right-[4%] bottom-2 -z-10 hidden w-[34%] max-w-[310px] @lg:block" />
                </div>
                <dl className="grid grid-cols-2 gap-y-4 py-5 @xl:grid-cols-4">
                    {stats.map(({ label, icon: Icon, value }) => (
                        <div key={label} className="border-slate-200 pl-3 even:border-l @xl:not-first:border-l @xl:pl-5 @5xl:pl-8">
                            <dt className="flex items-center gap-1.5 text-[13px] @xl:text-sm text-[#304a70]"><span className="hidden text-blue-700 @xl:inline-flex"><Icon /></span>{label}</dt>
                            <dd className="mt-1 text-2xl font-bold tabular-nums">{isPracticeStatsLoading ? '…' : value ?? '—'}</dd>
                        </div>
                    ))}
                </dl>
            </header>
            <div className="practice-tools">
                <PracticeSkills value={filters.skill} onChange={skill => setFilter('skill', skill)} />
                <Select size="large" className="w-full @xl:w-52" aria-label="Trạng thái" value={filters.status}
                    options={statusFilterOptions.map(item => item.value === 'ALL' ? { ...item, label: 'Tất cả trạng thái' } : item)}
                    onChange={status => setFilter('status', status)} />
            </div>
            {isLoading ? <PageLoadingState type="cards" cardCount={4} />
                : isError ? <PageErrorState title="Không thể tải lịch sử bài thi" onRetry={() => refetch()} />
                : !sessions.length ? (
                    <div className="practice-panel">
                        <Empty image={APP_EMPTY_IMAGE} description={filtered ? 'Không có bài thi phù hợp.' : 'Bạn chưa làm bài thi nào.'}>
                            {filtered ? <Button onClick={resetFilters}>Xóa bộ lọc</Button>
                                : <Button type="primary" onClick={() => navigate('/app/practice')}>Mở kho đề</Button>}
                        </Empty>
                    </div>
                ) : (
                    <section className="practice-panel">
                        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold" aria-live="polite">Lịch sử làm bài <span className="rounded-lg bg-slate-100 px-2 py-1 text-sm text-slate-600">{totalCount} đề</span></h2>
                        {sessions.map(session => {
                            const active = session.status === 'InProgress';
                            const skill = normalizeSkill(session.skillType);
                            const theme = skillMeta(skill);
                            const score = session.status === 'Completed' ? getSessionBandScore(session) : null;
                            const progress = session.totalQuestions > 0
                                ? Math.round(session.answeredQuestions * 100 / session.totalQuestions) : 0;
                            return (
                                <article key={session.sessionId} className="grid items-center gap-4 border-t border-slate-200 py-5 last:pb-0 @2xl:grid-cols-[1fr_11rem] @5xl:grid-cols-[1fr_11rem_17rem] @5xl:gap-8">
                                    <div className="flex min-w-0 items-start gap-3 @2xl:items-center @2xl:gap-5">
                                        <div className="grid size-14 shrink-0 place-items-center rounded-2xl @xl:size-20" style={{ backgroundColor: theme.background }}>
                                            <img alt="" className="w-[92%]" src={'/images/' + theme.art + '.svg'} />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <strong style={{ color: theme.ink }}>{session.examType} {formatSkillLabel(skill)}</strong>
                                                <Tag color={statusColorMap[session.status]}>{statusLabelMap[session.status] || session.status}</Tag>
                                            </div>
                                            <h3 className="my-2 text-[17px] leading-snug font-bold [overflow-wrap:anywhere]">{session.examTitle}</h3>
                                            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                                                <ClockCircleOutlined />{formatDateTimeToMinute(session.startedAt)}
                                                {(session.attemptCount ?? 0) > 1 && <span>· {session.attemptCount} lượt làm</span>}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-sm text-slate-600">
                                        {score != null && <div style={{ color: theme.ink }} className="mb-1 text-xl font-bold tabular-nums">Band {score.toFixed(1)}</div>}
                                        <div className="flex justify-between gap-2">
                                            <span>{session.answeredQuestions}/{session.totalQuestions} {skill === 'WRITING' ? 'task' : 'câu'}</span>
                                            {active && <strong>{progress}%</strong>}
                                        </div>
                                        {active && <>
                                            <Progress strokeColor={theme.ink} percent={progress} showInfo={false} size="small" />
                                            {session.timeRemaining != null && <span>Còn {formatSeconds(session.timeRemaining)}</span>}
                                            {!!session.resumeQuestionNumber && <div>Tiếp tục từ câu {session.resumeQuestionNumber}</div>}
                                        </>}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 @2xl:col-span-2 @5xl:col-span-1 @5xl:justify-end">
                                        <Button type="link" className="px-0" onClick={() => navigate('/app/practice/' + session.examId)}>Xem đề gốc</Button>
                                        {!active && <Button icon={<ReloadOutlined />}
                                            disabled={startSessionMutation.isPending}
                                            loading={startSessionMutation.isPending && typeof startSessionMutation.variables === 'object'
                                                && startSessionMutation.variables.examId === session.examId}
                                            onClick={() => {
                                                if (skill === 'SPEAKING' || skill === 'LISTENING') {
                                                    setPendingAttempt({ examId: session.examId, speaking: skill === 'SPEAKING' });
                                                } else handleStartNewAttempt(session.examId);
                                            }}>Làm lại</Button>}
                                        <Button type={active ? 'primary' : 'default'} size="large" className="w-full @md:w-auto @5xl:w-full"
                                            onClick={() => navigate(active ? getSessionRunnerPath(session.sessionId, session.skillType)
                                                : '/app/sessions/' + session.sessionId + '/submit')}>
                                            {active ? 'Tiếp tục làm bài' : session.status === 'Completed' ? 'Xem kết quả' : 'Xem bài làm'}
                                        </Button>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}
            {totalCount > pageSize && (
                <div className="mt-6">
                    <AppPagination
                        current={filters.page}
                        pageSize={pageSize}
                        total={totalCount}
                        onChange={(page) => setFilter('page', page)}
                        entityLabel="đề thi"
                        align="center"
                        showSizeChanger={false}
                    />
                </div>
            )}

            <ListeningAttemptModeModal
                speaking={pendingAttempt?.speaking}
                open={!!pendingAttempt}
                loading={startSessionMutation.isPending}
                onCancel={() => setPendingAttempt(null)}
                onSelectMode={(mode) => {
                    if (!pendingAttempt) {
                        return;
                    }

                    const { examId } = pendingAttempt;
                    setPendingAttempt(null);
                    handleStartNewAttempt(examId, mode);
                }}
            />
        </div>
    );
};

export const MyExamsPage = ClientMyExamsPage;
