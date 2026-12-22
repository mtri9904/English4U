import { Avatar } from 'antd';
import { CrownFilled } from '@ant-design/icons';
import type { LeaderboardItem } from '../types/leaderboard.types';

export function LeaderboardPodium({ topThree }: { topThree: LeaderboardItem[] }) {
    return (
        <ol className="ach-podium" aria-label="Học viên dẫn đầu">
            {topThree.map(item => (
                <li key={item.userId} data-rank={item.rank}>
                    <span className="ach-medal"><CrownFilled /> Hạng {item.rank}</span>
                    <Avatar size={55} src={item.avatarUrl}>{item.displayName?.charAt(0)}</Avatar>
                    <strong>{item.displayName}{item.isCurrentUser && ' (Bạn)'}</strong>
                    <b>{item.primaryMetricLabel}</b>
                    <small>{item.secondaryMetricLabel}</small>
                </li>
            ))}
        </ol>
    );
}
