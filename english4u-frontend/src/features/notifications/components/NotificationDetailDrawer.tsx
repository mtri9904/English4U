import { AppDrawer } from '@/components/AppDrawer';
import { Button, Typography } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import type { NotificationListItemDto } from '../types/notification.types';
import { NoticeHeading, NoticeMessage, NoticeRecipient } from './NotificationPresentation';

interface NotificationDetailDrawerProps {
    selected: NotificationListItemDto | null;
    onClose: () => void;
    onEdit: (item: NotificationListItemDto) => void;
}

export function NotificationDetailDrawer({ selected, onClose, onEdit }: NotificationDetailDrawerProps) {
    return (
        <AppDrawer open={!!selected} onClose={onClose} title={<NoticeHeading mode="view" />} styles={{ header: { background: '#edf5ff' } }} viewKey={selected?.id}
            footer={selected && <Button size="large" type="primary" icon={<EditOutlined />} onClick={() => {
                onClose();
                onEdit(selected);
            }}>Chỉnh sửa</Button>}>
            {selected && <div className="grid gap-6">
                <NoticeRecipient item={selected} />
                <NoticeMessage title={selected.title} message={selected.message} />
                <div className="border-t border-slate-200 pt-4 text-[13px] text-slate-600 [overflow-wrap:anywhere]">
                    Mã thông báo
                    <div className="mt-1"><Typography.Text copyable>{selected.id}</Typography.Text></div>
                </div>
            </div>}
        </AppDrawer>
    );
}
