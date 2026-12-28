import { UserAvatar } from '@/components/UserAvatar';
import { Tag } from 'antd';
import { BellOutlined, CheckCircleOutlined, ClockCircleOutlined, EditOutlined, MailOutlined, SendOutlined } from '@ant-design/icons';
import type { NotificationListItemDto } from '../types/notification.types';
import { roleStyle } from '../utils/notification.utils';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';

export function NoticeHeading({ mode }: { mode: 'create' | 'edit' | 'view' }) {
    const [Icon, title] = ({
        create: [SendOutlined, 'Tạo thông báo'],
        edit: [EditOutlined, 'Chỉnh sửa thông báo'],
        view: [MailOutlined, 'Chi tiết thông báo'],
    } as const)[mode];
    return <span className="flex items-center gap-3 text-[20px] font-bold tracking-tight text-[#101f3d]">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#1756c9] text-white"><Icon /></span>
        {title}
    </span>;
}

export function NoticeRecipient({ item }: { item: NotificationListItemDto }) {
    return <section className="text-[#101f3d]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold">Người nhận</h3>
            <Tag icon={item.isRead ? <CheckCircleOutlined /> : <MailOutlined />} color={item.isRead ? 'success' : 'blue'}>
                {item.isRead ? 'Đã đọc' : 'Chưa đọc'}
            </Tag>
        </div>
        <div className="flex items-center gap-3 [overflow-wrap:anywhere]">
            <UserAvatar name={item.userDisplayName} src={item.userAvatarUrl} group={(item.recipientCount ?? 1) > 1} size={44} style={{ background: '#e6efff', color: '#1756c9', flexShrink: 0 }} />
            <div>
                <strong className="text-[15px]">{item.userDisplayName}</strong>
                <span className="ml-2 text-xs text-slate-600">{roleStyle(item.userRole).label}</span>
                <div className="text-slate-600">{item.userEmail}</div>
            </div>
        </div>
        <div className="mt-4 flex items-center gap-2 text-[13px] text-slate-600">
            <ClockCircleOutlined /> Đã gửi lúc {formatDateTimeToMinute(item.createdAt)}
        </div>
    </section>;
}

export function NoticeMessage({ title, message, preview }: { title?: string; message?: string | null; preview?: boolean }) {
    return <article className="rounded-2xl border border-solid border-[#cddff9] bg-[#f4f8ff] text-[#101f3d]">
        <header className="flex items-center gap-2 border-b border-dashed border-[#bfd4f2] px-5 py-3 font-semibold text-[#1652b9]">
            <BellOutlined /> {preview ? 'Xem trước thông báo' : 'Thông báo từ English4U'}
        </header>
        <div className="p-5 [overflow-wrap:anywhere]">
            <h2 className="text-xl leading-snug font-bold tracking-tight">{title?.trim() || 'Tiêu đề thông báo'}</h2>
            {message?.trim() && <p className="mt-3 text-[15px] leading-7 whitespace-pre-wrap text-slate-700">{message.trim()}</p>}
        </div>
    </article>;
}
