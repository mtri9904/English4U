import { Link } from 'react-router-dom';
import { RightOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { UserAvatar } from '@/components/UserAvatar';
import type { LeaderboardCategory, LeaderboardItem } from '../types/leaderboard.types';

export function createAdminLeaderboardColumns(category: LeaderboardCategory): ColumnsType<LeaderboardItem> {
    const metric = (key: LeaderboardCategory) => key === category ? 'font-bold text-[#1756c9]' : '';
    return [
        {
            title: 'Hạng', key: 'rank', width: 92, sorter: (a, b) => a.rank - b.rank,
            render: (_, row) => <strong className="text-[#1756c9]">#{row.rank}</strong>,
        },
        {
            title: 'Học viên', key: 'user',
            render: (_, row) => <div className="interaction-person">
                <UserAvatar name={row.displayName} src={row.avatarUrl} level={row.level} size={40} />
                <div className="min-w-0">
                    <strong>{row.displayName}</strong>
                    <small>{row.email}</small>
                    {row.topBadge && <small>{row.topBadge}</small>}
                </div>
            </div>,
        },
        {
            title: 'Giờ học', key: 'hours', width: '13%', sorter: (a, b) => a.totalStudyHours - b.totalStudyHours,
            render: (_, row) => <span className={metric('diligence')}>{row.totalStudyHours.toFixed(1)} giờ</span>,
        },
        {
            title: 'Bài đã làm', key: 'exams', width: '14%', sorter: (a, b) => a.examsCompletedCount - b.examsCompletedCount,
            render: (_, row) => <span>{row.examsCompletedCount} bài</span>,
        },
        {
            title: 'Chuỗi ngày', key: 'streak', width: '15%', sorter: (a, b) => a.dailyStreakCount - b.dailyStreakCount,
            render: (_, row) => <div><span className={metric('streak')}>{row.dailyStreakCount} ngày</span>
                {row.longestStreakCount > row.dailyStreakCount && <small>Kỷ lục {row.longestStreakCount} ngày</small>}</div>,
        },
        {
            title: 'Band TB', key: 'band', width: '12%', sorter: (a, b) => (a.averageBandScore ?? -1) - (b.averageBandScore ?? -1),
            render: (_, row) => <span className={metric('score')}><span className="@[921px]:hidden">Band TB </span>{row.averageBandScore?.toFixed(1) ?? '—'}</span>,
        },
        {
            title: 'XP', key: 'xp', width: '11%', sorter: (a, b) => a.experiencePoints - b.experiencePoints,
            render: (_, row) => <strong>{row.experiencePoints.toLocaleString('vi-VN')} XP</strong>,
        },
        {
            key: 'action', width: 54,
            render: (_, row) => <Link to={'/admin/users?search=' + encodeURIComponent(row.email || row.displayName)}
                className="inline-grid size-9 place-items-center rounded-lg hover:bg-blue-50"
                aria-label={'Tìm trong danh sách học viên · ' + row.displayName}><RightOutlined /></Link>,
        },
    ];
}
