import { FireFilled } from '@ant-design/icons';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import type { UserProfileDto } from '../../types/user.types';

export interface ProfileStreakCardProps {
    profile: UserProfileDto;
}

export const ProfileStreakCard: React.FC<ProfileStreakCardProps> = ({ profile }) => {
    const { dailyStreakCount, longestStreakCount, lastActivityAt } = profile.gamification;
    return (
        <section className="profile-panel profile-streak">
            <h2><FireFilled /> Chuỗi ngày học</h2>
            <p><strong>{dailyStreakCount ?? 0} ngày</strong> Kỷ lục {longestStreakCount ?? 0} ngày</p>
            <small>Hoạt động gần nhất · {formatDateTimeToMinute(lastActivityAt) || 'Chưa có'}</small>
        </section>
    );
};
