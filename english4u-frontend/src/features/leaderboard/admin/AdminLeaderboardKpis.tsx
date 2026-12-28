import { ClockCircleOutlined, FileDoneOutlined, FireOutlined, TeamOutlined, ThunderboltOutlined, TrophyOutlined } from '@ant-design/icons';
import { AdminSummary } from '@/components/AdminRecords';
import type { AdminLeaderboardOverview } from '../types/leaderboard.types';

interface Props {
    data?: AdminLeaderboardOverview;
    refreshing: boolean;
    onRefresh: () => void;
}

export function AdminLeaderboardKpis({ data, refreshing, onRefresh }: Props) {
    return <AdminSummary variant="leaderboard" heading="Xếp hạng và thi đua"
        description="Theo dõi kết quả học tập, huy hiệu và thử thách tuần."
        refreshing={refreshing} onRefresh={onRefresh} statsFailed={false}
        metrics={[
            { label: 'Học viên', value: data?.totalLearners, icon: <TeamOutlined /> },
            { label: 'Bài hoàn thành', value: data?.totalExamsCompleted, icon: <FileDoneOutlined /> },
            { label: 'Giờ học', value: data?.totalStudyHours, icon: <ClockCircleOutlined /> },
            { label: 'Kỷ lục chuỗi', value: data && data.highestStreak + ' ngày', icon: <FireOutlined /> },
            { label: 'Band TB', value: data?.averageBandScore?.toFixed(1), icon: <TrophyOutlined /> },
            { label: 'Tổng XP', value: data?.totalXpAwarded, icon: <ThunderboltOutlined /> },
        ]} />;
}
