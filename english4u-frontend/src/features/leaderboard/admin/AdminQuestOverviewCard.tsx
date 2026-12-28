import { FlagOutlined } from '@ant-design/icons';
import type { AdminQuestStat } from '../types/leaderboard.types';
import { AchievementList } from './AchievementList';

export function AdminQuestOverviewCard({ quests, totalLearners }: { quests: AdminQuestStat[]; totalLearners: number }) {
    return <AchievementList title="Tỷ lệ hoàn thành thử thách" scope="Tuần này" icon={<FlagOutlined />}
        total={totalLearners} rows={quests.map(q => ({
            ...q, detail: 'Mục tiêu ' + q.target, count: q.completedLearnersCount, rate: q.completionRate,
        }))} />;
}
