import { SafetyCertificateOutlined } from '@ant-design/icons';
import type { AdminBadgeStat } from '../types/leaderboard.types';
import { AchievementList } from './AchievementList';

const tiers: Record<string, string> = { bronze: 'Đồng', silver: 'Bạc', gold: 'Vàng', diamond: 'Kim cương' };

export function AdminBadgeDistribution({ badges, totalLearners }: { badges: AdminBadgeStat[]; totalLearners: number }) {
    return <AchievementList title="Tỷ lệ mở khóa huy hiệu" scope="Từ trước đến nay" icon={<SafetyCertificateOutlined />}
        total={totalLearners} rows={badges.map(b => ({
            ...b, detail: tiers[b.tier] ?? b.tier, count: b.unlockedCount, rate: b.unlockedPercentage,
        }))} />;
}
