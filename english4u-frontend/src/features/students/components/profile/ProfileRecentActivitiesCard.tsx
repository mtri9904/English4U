import { ArrowRightOutlined, RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { skillMeta } from '@/features/client/constants/client.constants';
import { getSkillKey } from '@/features/client/utils/client.utils';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import type { UserProfileDto } from '../../types/user.types';

export interface ProfileRecentActivitiesCardProps {
    profile: UserProfileDto;
}

export const ProfileRecentActivitiesCard: React.FC<ProfileRecentActivitiesCardProps> = ({
    profile,
}) => {
    const activities = profile.recentExamActivities ?? [];
    return (
        <section className="profile-panel">
            <div className="profile-actions">
                <h2>Bài thi gần đây</h2>
                <Link to="/app/my-exams">Xem tất cả <ArrowRightOutlined /></Link>
            </div>
            {!activities.length && <p>Kết quả sẽ xuất hiện sau khi bạn hoàn thành bài thi đầu tiên.</p>}
            {activities.map(item => {
                const { icon, color, tint, label } = skillMeta[getSkillKey(item.skillType)];
                return (
                    <Link key={item.sessionId} className="profile-result" to={'/app/sessions/' + item.sessionId + '/submit'}>
                        <span style={{ background: tint, color }}>{icon}</span>
                        <span><strong title={item.examTitle}>{item.examTitle}</strong>
                            <small>{label} · {formatDateTimeToMinute(item.completedAt) || item.completedAt}</small>
                        </span>
                        <b>{item.bandScore?.toFixed(1) ?? 'Hoàn thành'}</b>
                        <RightOutlined />
                    </Link>
                );
            })}
        </section>
    );
};
