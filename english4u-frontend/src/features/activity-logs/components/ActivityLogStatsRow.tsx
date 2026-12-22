import { HistoryOutlined, CalendarOutlined, UserOutlined, CloudServerOutlined } from '@ant-design/icons';
import { AdminSummary } from '@/components/AdminRecords';
import type { ActivityLogStats } from '../types/activityLog.types';

interface Props {
    stats?: ActivityLogStats;
    refreshing: boolean;
    failed: boolean;
    onRefresh: () => void;
}

export function ActivityLogStatsRow({ stats, refreshing, failed, onRefresh }: Props) {
    const metrics = [
        { label: 'Tổng hoạt động', value: stats?.totalLogs, icon: <HistoryOutlined /> },
        { label: 'Hôm nay', value: stats?.todayLogs, icon: <CalendarOutlined /> },
        { label: 'Quản trị viên', value: stats?.adminActions, icon: <UserOutlined /> },
        { label: 'Hệ thống', value: stats?.systemActions, icon: <CloudServerOutlined /> },
    ];
    return <AdminSummary variant="activity" heading="Nhật ký hoạt động"
        description="Tra cứu thao tác của người dùng và các tác vụ tự động."
        metrics={metrics} refreshing={refreshing} statsFailed={failed} onRefresh={onRefresh} />;
}
