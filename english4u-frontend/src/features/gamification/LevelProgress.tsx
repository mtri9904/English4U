import { useEffect, useRef } from 'react';
import { App, Flex, Progress } from 'antd';
import { ThunderboltFilled, TrophyFilled } from '@ant-design/icons';
import type { UserGamificationDto, UserProfileDto } from '../students/types/user.types';

export function useLevelUp(profile?: UserProfileDto) {
    const { notification } = App.useApp();
    const previous = useRef<{ id: string; level: number } | null>(null);
    const id = profile?.id;
    const level = profile?.gamification.currentLevel;
    useEffect(() => {
        if (!profile || !id || !level || !profile.gamification.nextLevelExperience) return;
        const last = previous.current;
        previous.current = { id, level };
        if (last?.id === id && level > last.level) {
            notification.open({
                key: 'learner-level-up',
                icon: <TrophyFilled style={{ color: '#bc6900' }} />,
                message: 'Chúc mừng bạn đã lên cấp ' + level + '!',
                description: 'Bạn đã tích lũy ' + profile.gamification.experiencePoints + ' XP.',
                placement: 'topRight',
            });
        }
    }, [id, level, notification, profile]);
}

export function LevelProgress({ stats, detailed = false }: { stats: UserGamificationDto; detailed?: boolean }) {
    const { currentLevel, experiencePoints, levelProgressPercent, experienceToNextLevel, nextLevelExperience } = stats;
    return <Flex vertical gap={6} style={{ color: '#101f3d', fontSize: detailed ? 16 : 14 }}>
        <Flex align="center" justify="space-between" wrap gap={4}>
            <b><ThunderboltFilled style={{ color: '#1756c9' }} /> Cấp {currentLevel}</b>
            <span style={{ fontWeight: 600, color: '#1756c9' }}>{experiencePoints} XP</span>
        </Flex>
        <Progress aria-label={'Tiến độ lên cấp ' + (currentLevel + 1)} percent={levelProgressPercent}
            showInfo={false} strokeColor="#1756c9" trailColor="#dbe8fc" size={detailed ? 'default' : 'small'} />
        <span style={{ color: '#415675', fontSize: detailed ? 14 : 13 }}>
            Còn {experienceToNextLevel} XP lên cấp {currentLevel + 1}{detailed && ' · Mốc ' + nextLevelExperience + ' XP'}
        </span>
    </Flex>;
}
