import React from 'react';
import { Empty, Button, Progress } from 'antd';
import {
    ClockCircleOutlined,
    CheckCircleFilled,
    GiftFilled,
    ArrowRightOutlined,
    ThunderboltFilled,
    ReadOutlined,
    FireFilled,
    CustomerServiceOutlined,
    TrophyFilled,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { WeeklyQuest } from '../types/leaderboard.types';
import { useClaimQuestRewardMutation } from '../hooks/useLeaderboardQueries';

interface WeeklyQuestsSectionProps {
    quests: WeeklyQuest[];
}

const renderQuestIcon = (icon: string) => {
    switch (icon) {
        case '📖':
        case 'reading':
            return <ReadOutlined style={{ color: '#2563eb' }} />;
        case '🔥':
        case 'streak':
            return <FireFilled style={{ color: '#f97316' }} />;
        case '🎧':
        case 'dictation':
            return <CustomerServiceOutlined style={{ color: '#8b5cf6' }} />;
        case '⚡':
        case 'flashcard':
            return <ThunderboltFilled style={{ color: '#eab308' }} />;
        case '🏆':
        case 'exam':
            return <TrophyFilled style={{ color: '#10b981' }} />;
        default:
            return <TrophyFilled style={{ color: '#2563eb' }} />;
    }
};

export const WeeklyQuestsSection: React.FC<WeeklyQuestsSectionProps> = ({ quests }) => {
    const navigate = useNavigate();
    const claimMutation = useClaimQuestRewardMutation();

    if (!quests.length) return <Empty description="Chưa có thử thách tuần này." />;
    return (
        <>
            <div className="ach-head">
                <h2>Đã hoàn thành {quests.filter(q => q.isCompleted).length}/{quests.length} thử thách</h2>
                <span><ClockCircleOutlined /> Còn {quests[0].remainingDays} ngày</span>
            </div>
            <div className="ach-rewards">
                {quests.map(q => (
                    <article key={q.id}>
                        <div>{renderQuestIcon(q.icon)} <b>+{q.xpReward} XP</b></div>
                        <h3>{q.title}</h3><p>{q.description}</p>
                        <small>{q.progressLabel}</small>
                        <Progress showInfo={false} percent={100 * q.currentProgress / Math.max(1, q.targetProgress)} />
                        {q.isClaimed ? <strong><CheckCircleFilled /> Đã nhận thưởng</strong> :
                            q.isCompleted ? <Button type="primary" icon={<GiftFilled />} disabled={claimMutation.isPending}
                                loading={claimMutation.isPending && claimMutation.variables === q.id}
                                onClick={() => claimMutation.mutate(q.id)}>Nhận {q.xpReward} XP</Button>
                                : <Button onClick={() => navigate(q.actionUrl)}>Luyện ngay <ArrowRightOutlined /></Button>}
                    </article>
                ))}
            </div>
        </>
    );
};
