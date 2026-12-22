import { InboxOutlined, ClockCircleOutlined, SyncOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import type { FeedbackStats } from '../../types/feedback.types';

interface Props {
    stats?: FeedbackStats;
    isLoading: boolean;
    active: string;
    onChange: (value: string) => void;
}

export function AdminFeedbackStatsRow({ stats, isLoading, active, onChange }: Props) {
    const options = [
        { key: 'ALL', label: 'Tất cả', value: stats?.total, icon: InboxOutlined },
        { key: 'RECEIVED', label: 'Đã ghi nhận', value: stats?.received, icon: ClockCircleOutlined },
        { key: 'IN_PROGRESS', label: 'Đang xử lý', value: stats?.inProgress, icon: SyncOutlined },
        { key: 'RESOLVED', label: 'Đã xử lý', value: stats?.resolved, icon: CheckCircleOutlined },
        { key: 'REJECTED', label: 'Từ chối', value: stats?.rejected, icon: CloseCircleOutlined },
    ];
    return <div className="interaction-stats feedback-stats" role="group" aria-label="Lọc phản hồi theo trạng thái">
        {options.map(({ key, label, value, icon: Icon }) => (
            <button key={key} type="button" aria-pressed={key === active} onClick={() => onChange(key)}>
                <span><Icon />{label}</span><strong>{isLoading ? '—' : value?.toLocaleString('vi-VN') ?? '—'}</strong>
            </button>
        ))}
    </div>;
}
