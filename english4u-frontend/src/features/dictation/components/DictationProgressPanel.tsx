import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useState } from 'react';
import { Alert, Button, Flex, Progress, Skeleton, Tabs, Segmented } from 'antd';
import { AudioOutlined, AimOutlined, CalendarOutlined, EditOutlined, FlagOutlined, ReadOutlined, StarFilled, TrophyFilled, SafetyCertificateFilled, InfoCircleOutlined, ArrowRightOutlined, BookOutlined, HistoryOutlined, TrophyOutlined, CheckCircleFilled, ThunderboltOutlined } from '@ant-design/icons';
import { LoadMore, nextPage } from '@/components/LoadMore';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AppDrawer } from '@/components/AppDrawer';
import { useWeeklyQuestsQuery, useClaimQuestRewardMutation } from '@/features/leaderboard/hooks/useLeaderboardQueries';
import { dictationService } from '../services/dictation.service';
import type { Goal } from '../types/dictation.types';

const goalIcons = [<EditOutlined />, <AimOutlined />, <ThunderboltOutlined />, <AudioOutlined />];
const medalIcons = [<FlagOutlined />, <AudioOutlined />, <SafetyCertificateFilled />, <ReadOutlined />, <StarFilled />, <TrophyFilled />, <AimOutlined />];

function GroupTitle({ title, goals }: { title: string; goals: Goal[] }) {
    return <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <span className="text-sm text-slate-600">{goals.filter(g => g.completed).length}/{goals.length} hoàn thành</span>
    </div>;
}

function Goals({ goals, weekly = false, badges = false }: { goals: Goal[]; weekly?: boolean; badges?: boolean }) {
    const quests = useWeeklyQuestsQuery();
    const claim = useClaimQuestRewardMutation();
    return <Flex vertical className="divide-y divide-slate-100">
        {goals.map((g, index) => {
            const claimed = weekly && quests.data?.find(q => q.id === g.id)?.isClaimed;
            return <div key={g.id} className="flex items-center gap-3 py-4">
                <span aria-hidden className={`grid shrink-0 place-items-center ${badges ? 'size-12 rounded-full text-2xl ring-2 ring-inset' : 'size-10 rounded-xl text-lg'} ${g.completed
                    ? badges ? 'bg-amber-100 text-amber-700 ring-amber-300' : 'bg-emerald-50 text-emerald-700'
                    : badges ? 'bg-slate-100 text-slate-500 ring-slate-200' : weekly ? 'bg-violet-50 text-violet-700' : 'bg-blue-50 text-blue-700'}`}>
                    {badges ? medalIcons[index] ?? <TrophyOutlined /> : g.completed ? <CheckCircleFilled /> : weekly ? <CalendarOutlined /> : goalIcons[index]}
                </span>
                <div className="min-w-0 flex-1">
                <Flex align="center" justify="space-between" wrap gap={6}>
                    <strong>{g.title}</strong>
                    {weekly && g.completed && !claimed
                        ? <Button type="primary" disabled={!quests.data} loading={claim.isPending}
                            onClick={() => claim.mutate(g.id)}>Nhận {g.reward} XP</Button>
                        : g.reward > 0 && <span style={{ color: '#1756c9', whiteSpace: 'nowrap' }}>
                            {claimed || (!weekly && g.completed) ? 'Đã nhận ' : '+'}{g.reward} XP</span>}
                </Flex>
                <Flex gap={12} align="center" className="mt-1 text-xs text-slate-600">
                    <Progress strokeColor={g.completed ? '#047857' : weekly ? '#7953ca' : '#2563eb'} size="small" percent={Math.min(100, Math.floor(g.current * 100 / g.target))} showInfo={false} />
                    <span style={{ whiteSpace: 'nowrap' }}>{Math.min(g.current, g.target)}/{g.target} {g.unit}</span>
                </Flex>
                </div>
            </div>;
        })}
        {weekly && quests.isError && <Button onClick={() => quests.refetch()}>Tải lại trạng thái nhận thưởng</Button>}
    </Flex>;
}

export function DictationProgressPanel({ onPractice }: { onPractice: (words: string[]) => void }) {
    const [range, setRange] = useState(7);
    const [tab, setTab] = useState('');
    const key = ['dictation-progress', localStorage.getItem('userId')];
    const query = useQuery({
        queryKey: key,
        queryFn: dictationService.progress, retry: 1, gcTime: 0,
    });
    const historyQuery = useInfiniteQuery({
        queryKey: [...key, 'history'],
        initialPageParam: 1, getNextPageParam: nextPage, enabled: tab === 'history', staleTime: 60000,
        queryFn: ({ pageParam }) => dictationService.history(pageParam),
    });
    const mistakesQuery = useInfiniteQuery({
        queryKey: [...key, 'mistakes'],
        initialPageParam: 1, getNextPageParam: nextPage, enabled: tab === 'mistakes', staleTime: 60000,
        queryFn: ({ pageParam }) => dictationService.mistakes(pageParam),
    });
    if (!query.data) return query.isError
        ? <Alert type="warning" message="Chưa tải được tiến độ. Bạn vẫn có thể luyện tập."
            action={<Button onClick={() => query.refetch()}>Thử lại</Button>} />
        : <Skeleton active paragraph={{ rows: 1 }} title={false} />;
    const { progress } = query.data;
    const history = historyQuery.data?.pages.flatMap(p => p.items) ?? [];
    const mistakes = mistakesQuery.data?.pages.flatMap(p => p.items) ?? [];
    const activeList = tab === 'history' ? historyQuery : tab === 'mistakes' ? mistakesQuery : null;
    const practice = mistakes.filter(m => m.last !== m.word && /^[a-z][a-z'-]{0,38}$/i.test(m.word)).slice(0, 5);
    const recent = history.slice(0, range).reverse().map((entry, index) => ({ ...entry, order: index + 1 }));
    const summary = mistakesQuery.data?.pages[0];
    const emptyView = (words = false) => (
        <div className="mx-auto flex max-w-sm flex-col items-center py-8 text-center">
            <img alt="" className="mb-6 w-52 rounded-2xl bg-blue-50" src={words ? '/images/review-notes.svg' : '/images/study-desk.svg'} />
            <h3 className="text-xl font-bold tracking-tight text-slate-900">
                {words ? 'Chưa có từ cần ôn' : 'Bắt đầu bài nghe đầu tiên'}
            </h3>
            <p className="my-3 max-w-xs leading-6 text-slate-600">
                {words ? 'Các từ bạn viết sai hoặc bỏ sót sẽ xuất hiện ở đây để bạn luyện lại.'
                    : 'Hoàn thành một bài để xem độ chính xác, XP nhận được và theo dõi tiến bộ qua từng lần nghe.'}
            </p>
            <Button className="mt-3" type="primary" size="large" icon={<ArrowRightOutlined />} iconPosition="end"
                onClick={() => setTab('')}>Chọn bài luyện</Button>
        </div>
    );
    const tabs = [
        { key: 'quests', label: 'Nhiệm vụ', icon: <ThunderboltOutlined />, children: <>
            <GroupTitle title="Hôm nay" goals={progress.dailyGoals} />
            <Goals goals={progress.dailyGoals} />
            <div className="mb-6 mt-2 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-[13px] leading-5 text-blue-950">
                <InfoCircleOutlined className="mt-1" />
                <span>XP tính theo lần kiểm tra đầu tiên. Bài điền từ chỉ tính các ô trống. Thưởng ngày tự cộng ngoài giới hạn 150 XP.</span>
            </div>
            <GroupTitle title="Tuần này" goals={progress.weeklyGoals} />
            <Goals weekly goals={progress.weeklyGoals} />
        </> },
        { key: 'history', icon: <HistoryOutlined />, label: 'Lịch sử', children: history.length ? <>
            <Flex align="center" justify="space-between" wrap gap={10}>
                <h3 className="text-lg font-bold">Độ chính xác lần đầu</h3>
                <Segmented aria-label="Số bài gần nhất trên biểu đồ" value={range} onChange={setRange}
                    options={[7, 15, 30].map(value => ({ value, label: value + ' bài' }))} />
            </Flex>
            <p className="mt-2 text-sm text-slate-600">
                {recent.length} bài gần nhất{recent.length > 1 && ', từ cũ đến mới'} · Mới nhất <strong className="text-blue-700">{recent.at(-1)?.accuracy}%</strong>
            </p>
            <div className="mb-5 mt-3 h-52" role="group" aria-label="Độ chính xác theo thứ tự bài luyện">
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={recent} margin={{ top: 14, right: 16, bottom: 0, left: 0 }}>
                        <CartesianGrid vertical={false} stroke="#dbe6f5" strokeDasharray="4 4" />
                        <XAxis dataKey="order" axisLine={false} tickLine={false} tickMargin={8}
                            tick={{ fill: '#475569', fontSize: 12 }} interval="preserveStartEnd" minTickGap={12} />
                        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" width={44}
                            axisLine={false} tickLine={false} tick={{ fill: '#475569', fontSize: 12 }} />
                        <Tooltip cursor={{ stroke: '#93b4ed' }} content={({ active, payload }) => {
                            const item = payload?.[0]?.payload as typeof recent[number] | undefined;
                            return active && item ? (
                                <div className="max-w-48 rounded-xl border border-blue-100 bg-white p-3 text-sm shadow-sm [overflow-wrap:anywhere]">
                                    <strong className="text-blue-700">Bài {item.order} · {item.accuracy}%</strong>
                                    <div>{item.title}</div>
                                    <small>{new Date(item.at).toLocaleString('vi-VN')}</small>
                                </div>
                            ) : null;
                        }} />
                        <Line dataKey="accuracy" name="Độ chính xác" type="linear" stroke="#1959da" strokeWidth={2.5}
                            dot={{ r: recent.length > 15 ? 2 : 4, fill: 'white', strokeWidth: 2 }}
                            activeDot={{ r: 5 }} isAnimationActive={false} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
            <h3 className="text-lg font-bold">Bài đã luyện</h3>
            {history.map(h => <div key={h.id} className="flex items-center gap-3 border-b border-slate-100 py-4">
                <Progress type="circle" size={54} percent={h.accuracy} format={n => n + '%'} strokeColor={h.accuracy >= 90 ? '#047857' : '#2563eb'} />
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <strong>{h.title}</strong>
                    <div className="mt-1 text-xs text-slate-600">{new Date(h.at).toLocaleString('vi-VN', {dateStyle:'short', timeStyle:'short'})}</div>
                </div>
                <strong className="text-blue-700">+{h.xp} XP</strong>
            </div>)}<LoadMore query={historyQuery} /></> : emptyView() },
        { key: 'mistakes', icon: <BookOutlined />, label: 'Từ hay sai', children: mistakes.length ? <>
            <h3 className="text-lg font-bold">{summary?.corrected}/{summary?.totalCount} từ đã viết đúng ở lần gần nhất</h3>
            <p className="mb-4 mt-1 text-slate-600">Tổng hợp từ tất cả bài đã luyện. Bôi đen từ đúng để thêm vào Flashcard.</p>
            {practice.length > 0 && <Button type="primary" onClick={() => {
                setTab('');
                onPractice(practice.map(m => m.word));
            }}>Luyện lại {practice.length} từ với AI</Button>}
            {mistakes.map(m => <Flex key={m.word} align="center" justify="space-between" wrap gap={6}
                style={{ paddingBlock: 14, borderBottom: '1px solid #dbe6f5', overflowWrap: 'anywhere' }}>
                <div style={{ minWidth: 0 }}>
                    <strong data-dictation-word style={{ fontSize: 17, color: '#1756c9' }}>{m.word}</strong>
                    <div>{m.example ? <>Đã viết <del>{m.example}</del></> : 'Đã bỏ sót'} · {m.misses} lần sai</div>
                </div>
                {m.last === m.word && <span style={{ color: '#047857' }}>Đã đúng lần gần nhất</span>}
            </Flex>)}<LoadMore query={mistakesQuery} /></> : emptyView(true) },
        { key: 'badges', icon: <TrophyOutlined />, label: 'Huy hiệu', children: <>
            <GroupTitle title="Bộ sưu tập" goals={progress.badges} />
            <Goals badges goals={progress.badges} />
        </> },
    ];
    return <>
        <Flex align="center" justify="space-between" wrap gap={6} style={{ marginBottom: 16 }}>
            <Flex align="center" wrap gap={14}>
                <strong style={{ color: '#1756c9' }}>{progress.xp} XP luyện tập</strong>
                <span>{progress.count} câu đã luyện</span>
            </Flex>
            <Flex wrap gap={4}>{tabs.map(t => <Button key={t.key} type="text" icon={t.icon} onClick={() => setTab(t.key)}>
                {t.label}</Button>)}</Flex>
        </Flex>
        <AppDrawer open={!!tab} onClose={() => setTab('')} title={<span className="text-lg font-bold">Tiến độ chép chính tả</span>}
            styles={{ header: { background: '#eff6ff', borderBottom: 0 } }} viewKey={tab}
            toolbar={<div style={{ paddingInline: 'clamp(16px, 4vw, 24px)', flexShrink: 0 }}>
                <Tabs activeKey={tab} onChange={setTab} tabBarGutter={16} tabBarStyle={{ marginBottom: 0 }}
                    items={tabs.map(({ key, label }) => ({ key, label }))} />
            </div>}>
            <div className="mb-6 flex items-center gap-4 rounded-2xl bg-blue-50 p-4 text-blue-950">
                <Progress type="circle" size={76} strokeWidth={9} strokeColor="#1959da" trailColor="#d6e5ff"
                    percent={Math.floor(progress.todayXp / 150 * 100)}
                    format={() => <span className="text-lg font-bold text-blue-800">{progress.todayXp}<small className="block text-xs">/150 XP</small></span>} />
                <div>
                    <h3 className="font-bold">XP luyện câu hôm nay</h3>
                    <p className="mt-1 text-sm text-slate-600">Tổng cộng {progress.count} câu · {progress.xp} XP</p>
                </div>
            </div>
            {activeList && !activeList.data
                ? activeList.isError ? <Button onClick={() => activeList.refetch()}>Thử tải lại</Button> : <Skeleton active />
                : tabs.find(t => t.key === tab)?.children}
        </AppDrawer>
    </>;
}
