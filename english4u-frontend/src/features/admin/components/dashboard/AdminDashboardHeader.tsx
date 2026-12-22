import { Button } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

export function AdminDashboardHeader({ updated, refreshing, refresh }: {
    updated: number; refreshing: boolean; refresh: () => void;
}) {
    const navigate = useNavigate();
    return <div className="cms-heading">
        <div>
            <h1>Hoạt động học tập</h1>
            <small>Cập nhật lúc {new Date(updated).toLocaleString('vi-VN')}</small>
        </div>
        <div>
            <Button size="large" aria-label="Cập nhật số liệu" title="Cập nhật số liệu"
                loading={refreshing} onClick={refresh} icon={<ReloadOutlined />} />
            <Button size="large" type="primary" onClick={() => navigate('/admin/exams/create')} icon={<PlusOutlined />}>Tạo đề thi</Button>
        </div>
    </div>;
}
