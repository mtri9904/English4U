import { UserAvatar } from '@/components/UserAvatar';
import { Tag } from 'antd';
import { CrownFilled } from '@ant-design/icons';
import type { LeaderboardItem } from '../types/leaderboard.types';

export function LeaderboardPodium({ topThree }: { topThree: LeaderboardItem[] }) {
    return (
        <ol className="ach-podium" aria-label="Học viên dẫn đầu">
            {topThree.map(item => (
                <li key={item.userId} data-rank={item.rank}>
                    <span className="ach-medal"><CrownFilled /> Hạng {item.rank}</span>
                    <UserAvatar name={item.displayName} size={55} src={item.avatarUrl} />
                    <strong className="flex flex-wrap items-center justify-center gap-2">
                        <span className="min-w-0 [overflow-wrap:anywhere]">{item.displayName}{item.isCurrentUser && ' (Bạn)'}</span>
                        {item.level > 0 && <Tag color="blue" style={{ margin: 0 }}>Cấp {item.level}</Tag>}
                    </strong>
                    <b>{item.primaryMetricLabel}</b>
                    <small>{item.secondaryMetricLabel}</small>
                </li>
            ))}
        </ol>
    );
}
