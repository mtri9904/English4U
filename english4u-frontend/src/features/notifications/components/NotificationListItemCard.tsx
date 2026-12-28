import { UserAvatar } from '@/components/UserAvatar';
import { Button, Tag, Tooltip } from 'antd';
import { DeleteOutlined, EditOutlined, EyeOutlined } from '@ant-design/icons';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { roleStyle } from '../utils/notification.utils';
import type { NotificationListItemDto } from '../types/notification.types';

interface Props {
    item: NotificationListItemDto;
    isDeleting: boolean;
    onView: () => void;
    onEdit: () => void;
    onDelete: () => void;
}

export function NotificationListItemCard({ item, isDeleting, onView, onEdit, onDelete }: Props) {
    return <article className="interaction-row notice-row">
        <div className="interaction-text">
            <button type="button" onClick={onView} title={item.title}>{item.title}</button>
            {item.message && <p>{item.message}</p>}
            <small>{formatDateTimeToMinute(item.createdAt)}</small>
        </div>
        <div className="interaction-person">
            <UserAvatar name={item.userDisplayName} src={item.userAvatarUrl} group={(item.recipientCount ?? 1) > 1} style={{ background: '#e6efff', color: '#1756c9' }} />
            <div><strong>{item.userDisplayName}</strong><small>{item.userEmail}</small><small>{roleStyle(item.userRole).label}</small></div>
        </div>
        <Tag color={item.isRead ? 'success' : 'blue'}>{item.isRead ? 'Đã đọc' : 'Chưa đọc'}</Tag>
        <div className="notice-actions">
            <Tooltip title="Xem chi tiết"><Button type="text" aria-label="Xem chi tiết" icon={<EyeOutlined />} onClick={onView} /></Tooltip>
            <Tooltip title="Sửa thông báo"><Button type="text" aria-label="Sửa thông báo" icon={<EditOutlined />} onClick={onEdit} /></Tooltip>
            <Tooltip title="Xóa thông báo"><Button type="text" danger aria-label="Xóa thông báo" icon={<DeleteOutlined />} loading={isDeleting} onClick={onDelete} /></Tooltip>
        </div>
    </article>;
}
