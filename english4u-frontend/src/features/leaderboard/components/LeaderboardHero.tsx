import { FireFilled, TrophyOutlined, ThunderboltFilled } from '@ant-design/icons';
import type { UserGamificationHeader } from '../types/leaderboard.types';

interface Props {
    summary: UserGamificationHeader;
    userName?: string | null;
    participants?: number;
    rank?: number;
}

export function LeaderboardHero({ summary, userName, participants, rank }: Props) {
    const position = rank ?? summary.currentRank;
    return (
        <section className="ach-summary">
            <div><h1>Bảng xếp hạng</h1><p>{userName || 'Học viên'} · Cấp {summary.level}</p></div>
            <div><span><TrophyOutlined />Hạng của bạn</span><b>{position > 0 ? '#' + position : 'Chưa có'}</b>
                <small>{participants ?? 0} người tham gia</small></div>
            <div><span><ThunderboltFilled />Kinh nghiệm</span><b>{summary.totalXp} XP</b>
                <small>Còn {Math.max(0, summary.nextLevelXp - summary.totalXp)} XP để lên cấp</small></div>
            <div><span><FireFilled />Chuỗi học</span><b>{summary.dailyStreak} ngày</b>
                <small>{summary.badgesUnlockedCount}/{summary.totalBadgesCount} huy hiệu</small></div>
        </section>
    );
}
