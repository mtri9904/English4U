import { ClockCircleOutlined, FileDoneOutlined, TrophyOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { WEEKLY_GOAL } from '../../constants/client.constants';
import type { ClientDashboardSummaryDto } from '../../types/dashboard.types';
import { formatMinutes } from '../../utils/client.utils';

export function DashboardSummaryStrip({ summary }: { summary: ClientDashboardSummaryDto }) {
    const { completedThisWeek, weeklyGoal, completedCount, totalMinutes, bestBand, uniqueExamCount } = summary;
    const goal = weeklyGoal > 0 ? weeklyGoal : WEEKLY_GOAL;
    return (
        <section className="study-block study-summary">
            <div className="study-head">
                <h2>Mục tiêu tuần</h2>
                <Link to="/app/progress">Tiến trình</Link>
            </div>
            <div className="study-goal">
                <strong>{completedThisWeek}/{goal} bài</strong>
                <progress value={Math.min(completedThisWeek, goal)} max={goal} aria-label="Số bài đã hoàn thành tuần này" />
            </div>
            <dl>
                <div><dt><ClockCircleOutlined />Thời gian luyện</dt><dd>{formatMinutes(totalMinutes)}</dd></div>
                <div><dt><FileDoneOutlined />Bài hoàn thành</dt><dd>{completedCount} bài · {uniqueExamCount} đề</dd></div>
                <div><dt><TrophyOutlined />Điểm cao nhất</dt><dd>{bestBand != null ? bestBand.toFixed(1) : 'Chưa có'}</dd></div>
            </dl>
        </section>
    );
}
