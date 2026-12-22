import { Progress } from 'antd';
import { ArrowRightOutlined, ClockCircleOutlined, FileDoneOutlined, TrophyOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { WEEKLY_GOAL } from '../../constants/client.constants';
import type { ClientDashboardSummaryDto } from '../../types/dashboard.types';
import { formatMinutes } from '../../utils/client.utils';

export function DashboardSummaryStrip({ summary }: { summary: ClientDashboardSummaryDto }) {
    const { completedThisWeek, weeklyGoal, completedCount, totalMinutes, bestBand, uniqueExamCount } = summary;
    const goal = weeklyGoal > 0 ? weeklyGoal : WEEKLY_GOAL;
    return (
        <section className="study-block study-summary">
            <div className="study-week">
                <Progress type="circle" size={80} strokeWidth={9} strokeColor={completedThisWeek >= goal ? '#078678' : '#1756c9'}
                    trailColor="#e6eefb" percent={Math.min(100, 100 * completedThisWeek / goal)}
                    format={() => <strong>{completedThisWeek}/{goal}</strong>} />
                <div>
                    <h2>Mục tiêu tuần</h2>
                    <p>{completedThisWeek >= goal ? 'Bạn đã đạt mục tiêu tuần này!' : 'Còn ' + (goal - completedThisWeek) + ' bài để đạt mục tiêu'}</p>
                    <Link to="/app/progress">Xem tiến trình <ArrowRightOutlined /></Link>
                </div>
            </div>
            <dl>
                <div><dt><ClockCircleOutlined />Thời gian luyện</dt><dd>{formatMinutes(totalMinutes)}</dd></div>
                <div><dt><FileDoneOutlined />Bài hoàn thành</dt><dd>{completedCount} bài · {uniqueExamCount} đề</dd></div>
                <div><dt><TrophyOutlined />Điểm cao nhất</dt><dd>{bestBand != null ? bestBand.toFixed(1) : 'Chưa có'}</dd></div>
            </dl>
        </section>
    );
}
