import React, { useState, useMemo } from 'react';
import { Progress, Segmented, Empty } from 'antd';
import { CheckCircleFilled, LockFilled, SafetyCertificateFilled } from '@ant-design/icons';
import type { BadgeItem } from '../types/leaderboard.types';


interface BadgeShowcaseProps {
    badges: BadgeItem[];
}

export const BadgeShowcase: React.FC<BadgeShowcaseProps> = ({ badges }) => {
    const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

    const filteredBadges = useMemo(() => {
        if (filter === 'unlocked') return badges.filter((b) => b.unlocked);
        if (filter === 'locked') return badges.filter((b) => !b.unlocked);
        return badges;
    }, [badges, filter]);

    return (
        <>
            <div className="ach-head">
                <h2>Bộ sưu tập huy hiệu</h2>
                <Segmented value={filter} onChange={setFilter} options={[
                    { label: 'Tất cả', value: 'all' }, { label: 'Đã mở', value: 'unlocked' }, { label: 'Chưa mở', value: 'locked' },
                ]} />
            </div>
            {!filteredBadges.length && <Empty description="Chưa có huy hiệu trong nhóm này." />}
            <div className="ach-rewards">
                {filteredBadges.map(b => (
                    <article key={b.id} data-tier={b.tier}>
                        <div><SafetyCertificateFilled /> <b>{b.tier} · +{b.xpReward} XP</b></div>
                        <h3>{b.title}</h3><p>{b.description}</p>
                        {b.unlocked ? <strong><CheckCircleFilled /> Đã mở khóa {b.unlockedAt}</strong> :
                            <>
                                <Progress showInfo={false} percent={100 * b.currentProgress / Math.max(1, b.targetProgress)} />
                                <small><LockFilled /> {b.currentProgress}/{b.targetProgress} {b.progressUnit}</small>
                            </>}
                    </article>
                ))}
            </div>
        </>
    );
};
