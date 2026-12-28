import type { FC } from 'react';
import { Button, Empty, Input, Select } from 'antd';
import { ArrowRightOutlined, CheckCircleFilled, ClockCircleOutlined, FileTextOutlined, HistoryOutlined, SearchOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { AppPagination } from '@/components/AppPagination';
import { skillMeta, PracticeSkills } from '../components/PracticeSkills';
import { formatSkillLabel, getCatalogPrimarySkill, getExamVolume } from '../utils/exam.utils';
import { useUrlFilters } from '@/shared/hooks';
import { PageLoadingState, PageErrorState } from '@/components';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { usePracticeExamsQuery } from '@/features/exams/hooks/useExamQueries';
import { getSessionRunnerPath } from '@/features/exam-taking';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';

interface PracticeUrlFilters {
    search: string;
    skill: string;
    type: string;
    page: number;
}

const DEFAULT_PRACTICE_FILTERS: PracticeUrlFilters = {
    search: '',
    skill: 'ALL',
    type: 'ALL',
    page: 1,
};

export const ClientPracticePage: FC = () => {
    const {
        filters,
        getSearchInputValue,
        setFilter,
        resetFilters,
    } = useUrlFilters<PracticeUrlFilters>({
        defaultValues: DEFAULT_PRACTICE_FILTERS,
        pageKey: 'page',
    });

    const pageSize = 9;

    const { data: pagedData, isLoading, isError, refetch } = usePracticeExamsQuery({
        search: filters.search.trim() || undefined,
        skill: filters.skill !== 'ALL' ? filters.skill : undefined,
        examType: filters.type !== 'ALL' ? filters.type : undefined,
        pageNumber: filters.page,
        pageSize,
    });

    const exams = pagedData?.items ?? [];
    const totalCount = pagedData?.totalCount ?? 0;

    const filtered = !!getSearchInputValue('search') || filters.skill !== 'ALL' || filters.type !== 'ALL';

    return (
        <div className="practice-page @container">
            <header className="practice-banner relative isolate overflow-hidden">
                <div className="@2xl:max-w-[49%]">
                    <h1>Kho đề luyện thi</h1>
                    <p>Chọn kỹ năng và tìm đề phù hợp với thời gian bạn có.</p>
                    <Link to="/app/my-exams" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-white! px-4 font-semibold text-blue-800! hover:bg-blue-50!">
                        <HistoryOutlined /> Bài thi của tôi <ArrowRightOutlined />
                    </Link>
                </div>
                <img src="/images/exam-campus.svg" alt="" className="absolute right-0 bottom-0 -z-10 hidden w-[50%] max-w-[500px] @2xl:block" />
            </header>
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <Input size="large" className="min-w-0 basis-full @xl:flex-1 [&_input]:placeholder:text-slate-500" allowClear prefix={<SearchOutlined />}
                    aria-label="Tìm đề thi" placeholder="Tìm tên đề hoặc mô tả" value={getSearchInputValue('search')}
                    onChange={event => setFilter('search', event.target.value)} />
                <Select size="large" aria-label="Loại đề" className="flex-1 @xl:flex-none @xl:w-44" value={filters.type}
                    options={[{ label: 'Tất cả loại đề', value: 'ALL' }, { label: 'IELTS', value: 'IELTS' }]}
                    onChange={value => setFilter('type', value)} />
                <Button size="large" type="text" disabled={!filtered} onClick={resetFilters}>Xóa lọc</Button>
            </div>
            <div className="practice-tools">
                <PracticeSkills value={filters.skill} onChange={skill => setFilter('skill', skill)} />
                <span role="status" className="text-slate-600">{!isLoading && !isError && totalCount + ' đề thi'}</span>
            </div>

            {isLoading ? <PageLoadingState type="cards" cardCount={6} />
                : isError ? <PageErrorState title="Không thể tải kho đề" onRetry={() => refetch()} />
                : !exams.length ? (
                    <div className="practice-panel">
                        <Empty image={APP_EMPTY_IMAGE} description={filtered ? 'Không tìm thấy đề phù hợp.' : 'Chưa có đề thi.'}>
                            {filtered && <Button onClick={resetFilters}>Xóa bộ lọc</Button>}
                        </Empty>
                    </div>
                ) : (
                    <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
                        {exams.map(exam => {
                            const skill = getCatalogPrimarySkill(exam);
                            const theme = skillMeta(skill);
                            const active = exam.currentUserStatus === 'InProgress' && exam.activeSessionId;
                            const completed = exam.currentUserStatus === 'Completed';
                            const description = exam.description?.trim();
                            return (
                                <Link key={exam.id} to={active ? getSessionRunnerPath(active, skill) : '/app/practice/' + exam.id}
                                    className={'group flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border bg-white! transition-colors hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600 ' +
                                        (active ? 'border-blue-300' : 'border-[#dbe4f0]')}>
                                    <div className="flex items-center justify-between gap-2 px-5 py-2" style={{ backgroundColor: theme.background, color: theme.ink }}>
                                        <div>
                                            <strong className="block text-lg">{exam.examType} {formatSkillLabel(skill)}</strong>
                                            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm">
                                                <span className="inline-flex items-center gap-1.5"><ClockCircleOutlined />{exam.durationMinutes ? exam.durationMinutes + ' phút' : 'Không giới hạn'}</span>
                                                <span className="inline-flex items-center gap-1.5"><FileTextOutlined />{getExamVolume(exam, skill).value}</span>
                                            </div>
                                        </div>
                                        <img src={'/images/' + theme.art + '.svg'} alt="" className="w-[30%] max-w-28 motion-safe:transition-transform motion-safe:group-hover:-rotate-3" />
                                    </div>
                                    <div className="grow px-5 [overflow-wrap:anywhere]">
                                        <h2 title={exam.title} className="line-clamp-3 text-lg leading-snug font-bold text-[#101f3d] group-hover:text-blue-700">{exam.title}</h2>
                                        {description && !/^Generated from PDF upload/i.test(description) &&
                                            <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">{description}</p>}
                                    </div>
                                    <div className="mx-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 py-3 font-semibold">
                                        <div>
                                            <time className="block text-xs font-normal text-slate-600" dateTime={exam.createdAt}>{formatDateTimeToMinute(exam.createdAt)?.match(/\d{2}\/\d{2}\/\d{4}/)?.[0]}</time>
                                            <span className={active ? 'text-amber-800' : completed ? 'text-emerald-700' : 'text-slate-500'}>
                                                {completed && <CheckCircleFilled className="mr-1.5" />}{active ? 'Đang làm' : completed ? 'Đã làm' : 'Chưa làm'}
                                            </span>
                                        </div>
                                        <span className={'flex min-h-10 items-center gap-2 rounded-xl px-3 ' +
                                            (active ? 'bg-[#1756c9] text-white' : 'bg-blue-50 text-blue-700 group-hover:bg-blue-100')}>
                                            {active ? 'Tiếp tục' : 'Xem đề'} <ArrowRightOutlined />
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            {totalCount > pageSize && (
                <div className="mt-6">
                    <AppPagination current={filters.page} pageSize={pageSize} total={totalCount}
                        onChange={page => setFilter('page', page)} entityLabel="đề thi" align="center" showSizeChanger={false} />
                </div>
            )}
        </div>
    );
};

export const PracticeCatalogPage = ClientPracticePage;
