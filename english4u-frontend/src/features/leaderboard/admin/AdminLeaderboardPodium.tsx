import { TrophyFilled } from '@ant-design/icons';
import { UserAvatar } from '@/components/UserAvatar';
import type { LeaderboardItem } from '../types/leaderboard.types';

const places = [
    'from-amber-100 to-amber-50 text-amber-800',
    'from-slate-200 to-slate-50 text-slate-700',
    'from-orange-100 to-orange-50 text-orange-800',
];

export function AdminLeaderboardPodium({ topThree }: { topThree: LeaderboardItem[] }) {
    if (!topThree.length) return null;
    return <ol aria-label="Ba vị trí dẫn đầu" className="grid gap-2 @[700px]:grid-cols-3 @[900px]:gap-4">
        {topThree.map((item, i) => <li key={item.userId}
            className={'flex min-w-0 items-center gap-3 rounded-xl bg-linear-to-r p-3 @[900px]:gap-4 @[900px]:p-5 ' + places[i]}>
            <span className="grid justify-items-center text-xs font-bold">
                <TrophyFilled className="text-lg" /><span>#{item.rank}</span>
            </span>
            <UserAvatar name={item.displayName} src={item.avatarUrl} size={44} level={item.level} />
            <div className="min-w-0">
                <h3 title={item.displayName} className="truncate font-semibold text-[#101f3d]">{item.displayName}</h3>
                <strong className="text-lg tabular-nums">{item.primaryMetricLabel}</strong>
            </div>
        </li>)}
    </ol>;
}
