import { SendOutlined, MailOutlined, CheckCircleOutlined, CalendarOutlined } from '@ant-design/icons';
import type { ReadFilter } from '../constants/notification.constants';

interface Props {
    stats?: { total?: number; unread?: number; createdToday?: number } | null;
    isStatsLoading: boolean;
    active: ReadFilter;
    onChange: (value: ReadFilter) => void;
}

export function NotificationStatsRow({ stats, isStatsLoading, active, onChange }: Props) {
    const total = stats?.total ?? 0;
    const unread = stats?.unread ?? 0;
    const options = [
        { key: 'ALL', label: 'Tất cả', value: total, icon: SendOutlined },
        { key: 'unread', label: 'Chưa đọc', value: unread, icon: MailOutlined },
        { key: 'read', label: 'Đã đọc', value: Math.max(0, total - unread), icon: CheckCircleOutlined },
    ] as const;
    return <div className="interaction-stats" role="group" aria-label="Lọc theo trạng thái đọc">
        {options.map(({ key, label, value, icon: Icon }) => (
            <button key={key} type="button" aria-pressed={key === active} onClick={() => onChange(key)}>
                <span><Icon />{label}</span><strong>{isStatsLoading || !stats ? '—' : value.toLocaleString('vi-VN')}</strong>
            </button>
        ))}
        <div><span><CalendarOutlined />Gửi hôm nay</span><strong>{isStatsLoading || !stats ? '—' : stats.createdToday ?? 0}</strong></div>
    </div>;
}
