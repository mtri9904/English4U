import { Link } from 'react-router-dom';
import type { AdminDashboardDto } from '../../types/adminDashboard.types';
import { RightOutlined, TeamOutlined, GlobalOutlined, FileTextOutlined, PlaySquareOutlined, TrophyOutlined } from '@ant-design/icons';

export function AdminStatCards({ data }: { data: AdminDashboardDto }) {
    const { userStats: stats, publishedExamsCount, draftExamsCount, attemptsCount, completedAttempts } = data;
    const cards = [
        { label: 'Học viên', value: stats.totalUsers, icon: TeamOutlined, to: '/admin/users', hint: (stats.totalUsers - stats.activeUsers) + ' tài khoản bị khóa', color: '#195acb' },
        { label: 'Trực tuyến', value: stats.onlineUsers, icon: GlobalOutlined, hint: stats.activeUsers + ' tài khoản kích hoạt', color: '#087c6a' },
        { label: 'Đề đang mở', value: publishedExamsCount, icon: FileTextOutlined, to: '/admin/exams', hint: draftExamsCount + ' bản nháp', color: '#7650cc' },
        { label: 'Lượt thi', value: attemptsCount, icon: PlaySquareOutlined, to: '/admin/attempts', hint: completedAttempts + ' lượt hoàn thành', color: '#126997' },
        { label: 'Điểm trung bình', value: stats.globalAverageScore?.toFixed(1) ?? '—', icon: TrophyOutlined, hint: 'Toàn hệ thống', color: '#b75b08' },
    ];
    return <dl className="cms-stats">
        {cards.map(({ label, value, icon: Icon, hint, color, to }) => (
            <div key={label}>
                <dt><Icon style={{ color }} />{to ? <Link to={to}>{label}<RightOutlined /></Link> : label}</dt>
                <dd>{value.toLocaleString('vi-VN')}<small>{hint}</small></dd>
            </div>
        ))}
    </dl>;
}
