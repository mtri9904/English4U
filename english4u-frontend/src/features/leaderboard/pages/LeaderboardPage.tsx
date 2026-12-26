import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, Segmented, Spin, Empty } from 'antd';
import { PageErrorState } from '@/components';
import { TrophyOutlined, SafetyCertificateOutlined, AimOutlined } from '@ant-design/icons';
import '@/layouts/achievements.css';
import { useUserProfileQuery } from '@/features/students';
import { useLeaderboardOverviewQuery } from '../hooks/useLeaderboardQueries';
import type { LeaderboardCategory, LeaderboardPeriod } from '../types/leaderboard.types';
import { LeaderboardHero } from '../components/LeaderboardHero';
import { LeaderboardPodium } from '../components/LeaderboardPodium';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { BadgeShowcase } from '../components/BadgeShowcase';
import { WeeklyQuestsSection } from '../components/WeeklyQuestsSection';

export const LeaderboardPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();

    // 1. Read category, period, tab from URL search parameters with fallback defaults
    const categoryParam = searchParams.get('category');
    const category: LeaderboardCategory =
        categoryParam === 'streak' || categoryParam === 'score' ? categoryParam : 'diligence';

    const periodParam = searchParams.get('period');
    const period: LeaderboardPeriod =
        periodParam === 'month' || periodParam === 'all' ? periodParam : 'week';

    const tabParam = searchParams.get('tab');
    const mainTab =
        tabParam === 'badges' || tabParam === 'quests' ? tabParam : 'rankings';

    const update = (key: string, value: string) => {
        const next = new URLSearchParams(searchParams);
        next.set(key, value);
        if (key === 'category' || key === 'period') next.delete('page');
        setSearchParams(next, { replace: true });
    };

    const { data: userProfile } = useUserProfileQuery();
    const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
    const { data: overview, isLoading, isError, refetch } = useLeaderboardOverviewQuery(category, period, page);
    const total = Math.max(0, (overview?.totalParticipants ?? 0) - 3);
    React.useEffect(() => {
        if (overview && page > Math.max(1, Math.ceil(total / 10))) update('page', '1');
    }, [overview, page, total]);

    const rankings = overview?.rankings ?? [];
    const topThree = rankings.slice(0, 3);
    const currentUserRank = overview?.currentUserRank;

    const badges = overview?.badges ?? [];
    const quests = overview?.weeklyQuests ?? [];
    const ranking = (
        <>
            <div className="ach-filters">
                <Segmented aria-label="Tiêu chí" value={category} onChange={value => update('category', value)}
                    options={[{ value: 'diligence', label: 'Giờ học' }, { value: 'streak', label: 'Chuỗi ngày' }, { value: 'score', label: 'Điểm số' }]} />
                <Segmented aria-label="Thời gian" value={period} onChange={value => update('period', value)}
                    options={[{ value: 'week', label: 'Tuần này' }, { value: 'month', label: 'Tháng này' }, { value: 'all', label: 'Tất cả' }]} />
            </div>
            {isLoading ? <div className="ach-empty"><Spin /></div> : !rankings.length
                ? <Empty description="Chưa có kết quả trong thời gian này." />
                : <>
                    <LeaderboardPodium topThree={topThree} />
                    <LeaderboardTable key={category + period} items={rankings} total={total} page={page} onPage={p => update('page', String(p))} currentUserRank={currentUserRank} />
                </>}
        </>
    );

    return (
        <div className="achievements">
            {overview?.userSummary && <LeaderboardHero summary={overview.userSummary}
                userName={userProfile?.displayName} participants={overview.totalParticipants} rank={currentUserRank?.rank} />}
            <section className="ach-panel">
                {isError ? <PageErrorState title="Không thể tải bảng xếp hạng" subTitle="Vui lòng thử lại." onRetry={() => refetch()} />
                    : <Tabs activeKey={mainTab} onChange={value => update('tab', value)} items={[
                        { key: 'rankings', label: 'Xếp hạng', icon: <TrophyOutlined />, children: ranking },
                        { key: 'badges', label: 'Huy hiệu', icon: <SafetyCertificateOutlined />,
                            children: isLoading ? <Spin /> : <BadgeShowcase badges={badges} /> },
                        { key: 'quests', label: 'Thử thách tuần', icon: <AimOutlined />,
                            children: isLoading ? <Spin /> : <WeeklyQuestsSection quests={quests} /> },
                    ]} />}
            </section>
        </div>
    );
};
