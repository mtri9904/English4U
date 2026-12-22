import type { AdminDashboardDto } from '../../types/adminDashboard.types';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';

export function AdminTopExamsCard({ rows }: { rows: AdminDashboardDto['topExams'] }) {
    const max = Math.max(1, ...rows.map(row => row.count));
    return <section>
        <div className="cms-heading"><h2>Đề thi phổ biến</h2><Link to="/admin/exams">Kho đề <ArrowRightOutlined /></Link></div>
        {!rows.length && <p className="cms-empty">Chưa có đề thi nào được làm.</p>}
        <ol className="cms-ranking">
            {rows.map((row, index) => <li key={index}>
                <b>{index + 1}</b>
                <div>
                    <div><strong title={row.title}>{row.title}</strong><small>{row.type}</small></div>
                    <div className="cms-meter"><span style={{ width: row.count / max * 100 + '%' }} /></div>
                </div>
                <span>{row.count} lượt</span>
            </li>)}
        </ol>
    </section>;
}
