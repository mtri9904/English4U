import { ClockCircleOutlined, FileDoneOutlined, ReadOutlined, TrophyOutlined, StarOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { formatPracticeMinutes } from '../../utils/student.utils';
import type { UserProfileDto } from '../../types/user.types';

export interface ProfileStatCardsProps {
    profile: UserProfileDto;
}

export const ProfileStatCards: React.FC<ProfileStatCardsProps> = ({ profile }) => {
    const stats = profile.learning;
    const rows = [
        { icon: <ClockCircleOutlined />, label: 'Thời gian luyện', value: formatPracticeMinutes(stats.totalPracticeMinutes ?? 0) },
        { icon: <ReadOutlined />, label: 'Số đề đã hoàn thành', value: stats.uniqueExamCompletedCount ?? 0 },
        { icon: <FileDoneOutlined />, label: 'Lượt hoàn thành', value: stats.completedSessionCount ?? 0 },
        { icon: <StarOutlined />, label: 'Điểm trung bình', value: stats.averageBandScore?.toFixed(1) ?? '—' },
        { icon: <TrophyOutlined />, label: 'Điểm cao nhất', value: stats.bestBandScore?.toFixed(1) ?? '—' },
    ];
    return (
        <section className="profile-panel">
            <h2>Kết quả học tập</h2>
            <dl className="profile-stats">
                {rows.map(row => <div key={row.label}><dt>{row.icon}{row.label}</dt><dd>{row.value}</dd></div>)}
            </dl>
            <Link to="/app/progress">Xem tiến trình <ArrowRightOutlined /></Link>
        </section>
    );
};
