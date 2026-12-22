import type { AdminDashboardDto } from '../../types/adminDashboard.types';
import { Link } from 'react-router-dom';
import { TeamOutlined, FileTextOutlined, PlaySquareOutlined, RightOutlined } from '@ant-design/icons';

export function AdminQuickActionsCard({ data }: { data: AdminDashboardDto }) {
    return <section className="cms-shortcuts">
        <h2>Truy cập nhanh</h2>
        <Link to="/admin/users"><TeamOutlined /><span>Học viên<small>{data.userStats.onlineUsers} đang trực tuyến</small></span><RightOutlined /></Link>
        <Link to="/admin/exams"><FileTextOutlined /><span>Quản lý đề thi<small>{data.draftExamsCount} bản nháp</small></span><RightOutlined /></Link>
        <Link to="/admin/attempts"><PlaySquareOutlined /><span>Lượt thi<small>{data.inProgressAttempts} đang thi · {data.abandonedAttempts} bỏ dở</small></span><RightOutlined /></Link>
    </section>;
}
