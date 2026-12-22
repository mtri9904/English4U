import { ClockCircleOutlined, FileDoneOutlined, FireFilled, TrophyOutlined } from '@ant-design/icons';
import { formatMinutes } from '@/features/client/utils/client.utils';
import type { ClientProgressStatsDto } from '@/features/client/types/dashboard.types';

export function ProgressStatsOverview({ stats }: { stats: ClientProgressStatsDto }) {
    return (
        <section className="ach-summary">
            <div>
                <h1>Tiến trình học</h1>
                <p>Đã luyện {stats.skillsDoneCount}/4 kỹ năng</p>
            </div>
            <div><span><TrophyOutlined />Điểm cao nhất</span><b>{stats.bestBand?.toFixed(1) ?? '—'}</b>
                <small>Trung bình {stats.averageBand?.toFixed(1) ?? '—'}</small></div>
            <div><span><ClockCircleOutlined />Thời gian học</span><b>{formatMinutes(stats.totalMinutes)}</b>
                <small><FileDoneOutlined /> {stats.completedCount} bài hoàn thành</small></div>
            <div><span><FireFilled />Chuỗi học</span><b>{stats.dailyStreakCount} ngày</b>
                <small>Kỷ lục {stats.longestStreakCount} ngày</small></div>
        </section>
    );
}
