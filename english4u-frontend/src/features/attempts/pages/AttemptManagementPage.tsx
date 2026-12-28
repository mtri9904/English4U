import { UserAvatar } from '@/components/UserAvatar';
import { useMemo, useState } from 'react';
import { Button, Progress, Segmented, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { TeamOutlined, TrophyOutlined, CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, RightOutlined, PlaySquareOutlined } from '@ant-design/icons';
import { AdminRecords, RecordDrawer } from '@/components/AdminRecords';
import { useUrlFilters } from '@/shared/hooks';
import { useAdminAttemptDetailQuery, useAdminAttemptsQuery, useAdminAttemptStatsQuery } from '../hooks/useAttemptQueries';
import type { AdminAttemptListItemDto, AdminAttemptDetailDto } from '../types/attempt.types';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { STATUS_OPTIONS } from '../constants/attempt.constants';
import { formatSeconds, getStatus, getSkill } from '../utils/attempt.utils';

function StatusBadge({ status }: { status: string }) {
    const meta = getStatus(status);
    return <Tag bordered={false} style={{ color: meta.text, background: meta.bg }}>{meta.label}</Tag>;
}

function score(auto: number | null, maximum: number, band: number | null) {
    if (auto != null) return maximum > 0 ? auto + '/' + maximum : String(auto);
    return band != null && band > 0 ? band.toFixed(1) + ' Band' : '—';
}

function AttemptDetails({ detail }: { detail: AdminAttemptDetailDto }) {
    const [wrongOnly, setWrongOnly] = useState(false);
    const { result, answers } = detail;
    const wrong = answers.filter(answer => answer.isCorrect === false);
    const shown = wrongOnly ? wrong : answers;
    return <>
        <header>
            <StatusBadge status={detail.status} />
            <span className="text-slate-600">{[getSkill(detail.skillType).label, detail.examType].filter(Boolean).join(' · ')}</span>
            <h2 className="my-3">{detail.examTitle}</h2>
            <strong>{detail.userDisplayName}</strong><p className="text-slate-600">{detail.userEmail}</p>
        </header>
        <dl className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
            <div><dt>Đã trả lời</dt><dd className="text-xl">{detail.answeredQuestions}/{detail.totalQuestions}</dd></div>
            <div><dt>Điểm số</dt><dd className="text-xl">{result ? score(result.totalAutoScore, result.maxAutoScore || detail.totalQuestions, result.totalBandScore) : '—'}</dd></div>
            {result && <>
                <div><dt>Câu đúng</dt><dd>{result.correctQuestions}</dd></div>
                <div><dt>Độ chính xác</dt><dd>{result.accuracyPercent != null ? result.accuracyPercent + '%' : '—'}</dd></div>
            </>}
            <div><dt>Bắt đầu</dt><dd>{formatDateTimeToMinute(detail.startedAt) || '—'}</dd></div>
            <div><dt>Kết thúc</dt><dd>{formatDateTimeToMinute(detail.endedAt) || 'Chưa nộp'}</dd></div>
            <div><dt>Thời gian còn lại</dt><dd>{formatSeconds(detail.timeRemaining)}</dd></div>
            <div><dt>Vị trí dừng</dt><dd>{detail.resumeQuestionNumber ? 'Câu ' + detail.resumeQuestionNumber : '—'}</dd></div>
        </dl>
        <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3>Câu trả lời</h3>
                {!!answers.length && <Segmented aria-label="Lọc câu trả lời" value={wrongOnly ? 'wrong' : 'all'}
                    options={[{ label: 'Tất cả (' + answers.length + ')', value: 'all' }, { label: 'Câu sai (' + wrong.length + ')', value: 'wrong' }]}
                    onChange={value => setWrongOnly(value === 'wrong')} />}
            </div>
            {!shown.length && <p className="text-slate-600">{wrongOnly ? 'Không có câu nào được chấm sai.' : 'Chưa có câu trả lời.'}</p>}
            <ol className="divide-y divide-slate-200">
                {shown.map(answer => <li key={answer.questionId} className="py-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <strong>Câu {answer.questionNumber ?? '—'}</strong>
                        {answer.isCorrect == null ? <Tag>Chưa chấm</Tag> :
                            <Tag color={answer.isCorrect ? 'success' : 'error'}>{answer.isCorrect ? 'Đúng' : 'Sai'}</Tag>}
                        <span className="ml-auto text-[13px] text-slate-600">{answer.scoreEarned} điểm</span>
                    </div>
                    <p className="my-2 whitespace-pre-wrap text-slate-600">{answer.questionContent}</p>
                    <p className="whitespace-pre-wrap">Trả lời · <strong>{answer.submittedAnswer || 'Chưa nhập'}</strong></p>
                </li>)}
            </ol>
        </section>
    </>;
}

interface AttemptUrlFilters {
    search: string;
    status: string;
    page: number;
    pageSize: number;
}

const DEFAULT_ATTEMPT_FILTERS: AttemptUrlFilters = {
    search: '',
    status: 'ALL',
    page: 1,
    pageSize: 10,
};

export const AttemptManagementPage = () => {
    const {
        filters,
        getSearchInputValue,
        setFilter,
        setFilters,
        resetFilters,
    } = useUrlFilters<AttemptUrlFilters>({
        defaultValues: DEFAULT_ATTEMPT_FILTERS,
        pageKey: 'page',
    });

    const [selectedSessionId, setSession] = useState('');

    const queryParams = useMemo(() => ({
        search: filters.search.trim() || undefined,
        searchTerm: filters.search.trim() || undefined,
        status: filters.status === 'ALL' ? undefined : filters.status,
        pageNumber: filters.page,
        pageSize: filters.pageSize,
    }), [filters.search, filters.status, filters.page, filters.pageSize]);

    const { data: pagedData, isLoading, refetch, isFetching, isError } = useAdminAttemptsQuery(queryParams);
    const { data: stats, refetch: refreshStats, isError: statsFailed } = useAdminAttemptStatsQuery();
    const { data: detail, isLoading: isDetailLoading, refetch: retryDetail } = useAdminAttemptDetailQuery(selectedSessionId, !!selectedSessionId);
    const columns: ColumnsType<AdminAttemptListItemDto> = [
        {
            title: 'Học viên', key: 'user', width: '25%',
            render: (_, row) => <div className="interaction-person">
                <UserAvatar name={row.userDisplayName || row.userEmail} src={row.userAvatarUrl} size={40} style={{ background: '#e6efff', color: '#1756c9' }} />
                <div><strong>{row.userDisplayName || '—'}</strong><small>{row.userEmail}</small></div>
            </div>,
        },
        {
            title: 'Đề thi', key: 'exam',
            render: (_, row) => <div className="interaction-text">
                <button type="button" title={row.examTitle} onClick={() => setSession(row.sessionId)}>{row.examTitle}</button>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                    <span style={{ color: getSkill(row.skillType).text }} className="font-semibold">{getSkill(row.skillType).label}</span>
                    {row.examType}
                </div>
            </div>,
        },
        {
            title: 'Tiến độ', key: 'progress', width: 180,
            render: (_, row) => <div className="grid max-w-44 gap-1 leading-none">
                <div className="flex flex-wrap items-center justify-between gap-1">
                    <StatusBadge status={row.status} /><span className="text-[13px] tabular-nums">{row.answeredQuestions}/{row.totalQuestions}</span>
                </div>
                <Progress size="small" showInfo={false} percent={row.totalQuestions ? row.answeredQuestions / row.totalQuestions * 100 : 0} />
            </div>,
        },
        {
            title: 'Điểm', key: 'score', width: 100,
            render: (_, row) => <strong className="tabular-nums"><span className="@[921px]:hidden text-[13px] font-medium text-slate-600">Điểm · </span>{score(row.totalAutoScore ?? row.readingScore ?? row.listeningScore, row.totalQuestions, row.totalBandScore)}</strong>,
        },
        {
            title: 'Bắt đầu', key: 'time', width: '16%',
            render: (_, row) => <span className="text-[13px] text-slate-600 tabular-nums">
                <span className="@[921px]:hidden">Bắt đầu · </span>{formatDateTimeToMinute(row.startedAt) || '—'}
            </span>,
        },
        {
            title: '', key: 'detail', width: 60,
            render: (_, row) => <Button type="text" aria-label={'Xem lượt thi của ' + row.userDisplayName}
                icon={<RightOutlined />} onClick={() => setSession(row.sessionId)} />,
        },
    ];

    return <>
        <AdminRecords heading="Lượt thi" description="Theo dõi tiến độ làm bài và xem từng câu trả lời của học viên."
            metrics={[
                { label: 'Tổng lượt thi', value: stats?.totalAttempts, icon: <PlaySquareOutlined /> },
                { label: 'Hoàn thành', value: stats?.completedAttempts, icon: <CheckCircleOutlined /> },
                { label: 'Đang thi', value: stats?.inProgressAttempts, icon: <ClockCircleOutlined /> },
                { label: 'Bỏ dở', value: stats?.abandonedAttempts, icon: <CloseCircleOutlined /> },
                { label: 'Điểm TB', value: stats?.averageScore?.toFixed(1), icon: <TrophyOutlined /> },
                { label: 'Học viên', value: stats?.uniqueUsersCount, icon: <TeamOutlined /> },
            ]}
            placeholder="Tìm học viên, email hoặc đề thi" search={getSearchInputValue('search')}
            onSearch={value => setFilter('search', value)} status={filters.status} options={STATUS_OPTIONS}
            onStatus={value => setFilter('status', value)} onReset={resetFilters}
            loading={isLoading} refreshing={isFetching} failed={isError} statsFailed={statsFailed}
            onRefresh={() => { refetch(); refreshStats(); }} rowKey="sessionId" columns={columns}
            rows={pagedData?.items ?? []} total={pagedData?.totalCount ?? 0} entity="lượt thi"
            page={filters.page} pageSize={filters.pageSize} onPage={(page, pageSize) => setFilters({ page, pageSize })} />
        <RecordDrawer id={selectedSessionId} title="Chi tiết lượt thi" icon={<PlaySquareOutlined />}
            loading={isDetailLoading} onClose={() => setSession('')} onRetry={() => retryDetail()}>
            {detail && <AttemptDetails key={detail.sessionId} detail={detail} />}
        </RecordDrawer>
    </>;
};
