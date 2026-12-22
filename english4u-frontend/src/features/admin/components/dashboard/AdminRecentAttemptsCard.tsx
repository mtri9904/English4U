import type { AdminDashboardDto } from '../../types/adminDashboard.types';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import { formatStatus, getStatusColor } from '../../utils/admin.utils';
import { skillLabel } from '../../constants/admin.constants';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';

export function AdminRecentAttemptsCard({ rows }: { rows: AdminDashboardDto['recentAttempts'] }) {
    return <section>
        <div className="cms-heading"><h2>Lượt thi gần đây</h2><Link to="/admin/attempts">Xem tất cả <ArrowRightOutlined /></Link></div>
        {!rows.length ? <p className="cms-empty">Chưa có lượt thi nào.</p> :
            <div className="cms-scroll" tabIndex={0} aria-label="Danh sách lượt thi">
                <table>
                    <thead><tr><th>Học viên</th><th>Đề thi</th><th>Trạng thái</th><th>Điểm</th></tr></thead>
                    <tbody>{rows.map(row => {
                        const status = row.status === 'InProgress' ? 'in_progress' : row.status;
                        const tone = getStatusColor(status);
                        const score = row.totalAutoScore ?? row.readingScore ?? row.listeningScore;
                        return <tr key={row.sessionId}>
                            <td><strong title={row.userDisplayName}>{row.userDisplayName}</strong><small title={row.userEmail}>{row.userEmail}</small></td>
                            <td><strong title={row.examTitle}>{row.examTitle}</strong>
                                <small>{skillLabel[row.skillType] ?? row.skillType} · {formatDateTimeToMinute(row.startedAt)}</small></td>
                            <td><span style={{ background: tone.bg, color: tone.text }}>{formatStatus(status)}</span></td>
                            <td>{score != null ? score + (row.totalQuestions ? '/' + row.totalQuestions : '') : row.totalBandScore ?? '—'}</td>
                        </tr>;
                    })}</tbody>
                </table>
            </div>}
    </section>;
}
