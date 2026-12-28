import { useSearchParams } from 'react-router-dom';
import { Alert, Segmented, Skeleton, Tabs } from 'antd';
import { FlagOutlined, SafetyCertificateOutlined, TrophyOutlined } from '@ant-design/icons';
import { PageErrorState } from '@/components';
import { useAdminLeaderboardOverviewQuery } from '../hooks/useLeaderboardQueries';
import { AdminLeaderboardKpis } from './AdminLeaderboardKpis';
import { AdminLeaderboardPodium } from './AdminLeaderboardPodium';
import { AdminLeaderboardTable } from './AdminLeaderboardTable';
import { AdminBadgeDistribution } from './AdminBadgeDistribution';
import { AdminQuestOverviewCard } from './AdminQuestOverviewCard';

const tabs = [
    { key: 'rankings', label: 'Xếp hạng', icon: <TrophyOutlined /> },
    { key: 'badges', label: 'Huy hiệu', icon: <SafetyCertificateOutlined /> },
    { key: 'quests', label: <>Thử thách<span className="@max-[460px]:hidden"> tuần</span></>, icon: <FlagOutlined /> },
];

export function AdminLeaderboardPage() {
    const [params, setParams] = useSearchParams();
    const sort = params.get('category');
    const category = sort === 'streak' || sort === 'score' ? sort : 'diligence';
    const range = params.get('period');
    const period = range === 'month' || range === 'all' ? range : 'week';
    const tab = params.get('tab');
    const active = tab === 'badges' || tab === 'quests' ? tab : 'rankings';
    const change = (key: string) => (value: string) => {
        const next = new URLSearchParams(params);
        next.set(key, value);
        setParams(next, { replace: true });
    };
    const { data, isLoading, isError, refetch, isFetching } = useAdminLeaderboardOverviewQuery(category, period);

    return <div className="interaction-page">
        <AdminLeaderboardKpis data={data} refreshing={isFetching} onRefresh={() => refetch()} />
        <section className="interaction-panel min-w-0">
            <Tabs activeKey={active} onChange={change('tab')} items={tabs} tabBarGutter={18}
                className="font-semibold @max-[460px]:[&_.ant-tabs-tab-icon]:hidden! @max-[460px]:[&_.ant-tabs-tab]:text-[13px]!" />
            {active === 'rankings' && <div className="mb-4 flex flex-col gap-3 @[670px]:flex-row @[670px]:justify-between">
                <Segmented className="@[670px]:w-72! [&_.ant-segmented-item-label]:px-1! [&_.ant-segmented-item-label]:leading-8!" block aria-label="Tiêu chí xếp hạng" value={category} onChange={change('category')}
                    options={[{ value: 'diligence', label: 'Giờ học' }, { value: 'streak', label: 'Chuỗi ngày' }, { value: 'score', label: 'Band TB' }]} />
                <Segmented className="@[670px]:w-72! [&_.ant-segmented-item-label]:px-1! [&_.ant-segmented-item-label]:leading-8!" block aria-label="Kỳ thống kê" value={period} onChange={change('period')}
                    options={[{ value: 'week', label: 'Tuần này' }, { value: 'month', label: 'Tháng này' }, { value: 'all', label: 'Tất cả' }]} />
            </div>}
            {isError && data && <Alert type="warning" showIcon message="Chưa thể làm mới. Dữ liệu bên dưới là lần tải gần nhất." />}
            {isLoading ? <Skeleton active paragraph={{ rows: 7 }} /> : !data ?
                <PageErrorState title="Không tải được bảng xếp hạng" status="warning" onRetry={() => refetch()} /> :
                active === 'badges' ? <AdminBadgeDistribution badges={data.badgeDistribution} totalLearners={data.totalLearners} /> :
                active === 'quests' ? <AdminQuestOverviewCard quests={data.questOverview} totalLearners={data.totalLearners} /> :
                <>
                    {category === 'streak' && <p className="mb-4 text-slate-600">Xếp theo chuỗi hiện tại. Kỳ đã chọn áp dụng cho giờ học, số bài và Band TB.</p>}
                    <AdminLeaderboardPodium topThree={data.rankings.slice(0, 3).filter(item => category !== 'score' || item.averageBandScore != null)} />
                    <AdminLeaderboardTable items={data.rankings} activeLearners={data.activeLearners} category={category} />
                </>}
        </section>
    </div>;
}
