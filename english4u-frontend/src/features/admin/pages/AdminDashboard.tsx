import { Skeleton } from 'antd';
import { PageErrorState } from '@/components';
import { AdminDashboardHeader, AdminStatCards, AdminAnalyticsCharts, AdminTopExamsCard,
    AdminRecentAttemptsCard, AdminQuickActionsCard } from '../components/dashboard';
import { useAdminDashboardQuery } from '../hooks/useAdminDashboardQuery';
import '../components/dashboard/overview.css';

export const AdminDashboard = () => {
    const { data, isLoading, isFetching, isError, dataUpdatedAt, refetch } = useAdminDashboardQuery();
    if (isLoading) return <Skeleton active paragraph={{ rows: 10 }} />;
    if (!data) return <PageErrorState title="Không thể tải tổng quan" onRetry={() => void refetch()} />;

    return (
        <div className="cms-overview">
            <AdminDashboardHeader updated={dataUpdatedAt} refreshing={isFetching} refresh={() => void refetch()} />
            {isError && <p role="alert">Chưa cập nhật được số liệu. Bạn đang xem dữ liệu lần trước.</p>}
            <AdminStatCards data={data} />
            <div className="cms-insights">
                <AdminAnalyticsCharts rows={data.attemptsBySkill} />
                <AdminTopExamsCard rows={data.topExams} />
            </div>
            <div className="cms-activity">
                <AdminRecentAttemptsCard rows={data.recentAttempts} />
                <AdminQuickActionsCard data={data} />
            </div>
        </div>
    );
};
