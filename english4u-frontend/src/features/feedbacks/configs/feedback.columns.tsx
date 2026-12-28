import { UserAvatar } from '@/components/UserAvatar';
import type { ColumnsType } from 'antd/es/table';
import { Button, Typography, Tag } from 'antd';
import { RightOutlined } from '@ant-design/icons';
import { FeedbackCategory, FeedbackState } from '../components/FeedbackMeta';
import { FEEDBACK_PRIORITIES } from '../constants/feedback.constants';
import type { FeedbackListItem } from '../types/feedback.types';

export function createFeedbackColumns({ onSelectFeedback }: {
    onSelectFeedback: (item: FeedbackListItem) => void;
}): ColumnsType<FeedbackListItem> {
    return [
        {
            title: 'Phản hồi', key: 'feedback',
            render: (_, item) => <div className="interaction-text">
                <button type="button" title={item.title} onClick={() => onSelectFeedback(item)}>{item.title}</button>
                <small><Typography.Text copyable={{ tooltips: ['Sao chép mã', 'Đã sao chép'] }}>{item.code}</Typography.Text> · <span className="inline-block">{item.createdAt}</span></small>
            </div>,
        },
        {
            title: 'Người gửi', key: 'sender', width: '20%',
            render: (_, item) => <div className="interaction-person">
                <UserAvatar name={item.senderName} src={item.senderAvatarUrl} style={{ background: '#fbeaf1', color: '#872f55' }} />
                <div><strong>{item.senderName}</strong><small>{item.senderRole}</small></div>
            </div>,
        },
        {
            title: 'Phân loại', key: 'type', width: '17%',
            render: (_, item) => <FeedbackCategory type={item.type} />,
        },
        {
            title: 'Ưu tiên', key: 'priority', width: 128,
            render: (_, item) => <Tag color={{ LOW: 'default', MEDIUM: 'blue', HIGH: 'orange', URGENT: 'red' }[item.priority]}>
                {FEEDBACK_PRIORITIES[item.priority]?.label ?? item.priority}
            </Tag>,
        },
        {
            title: 'Trạng thái', key: 'status', width: 155,
            render: (_, item) => <FeedbackState status={item.status} />,
        },
        {
            title: '', key: 'actions', width: 66,
            render: (_, item) => <Button type="text" title="Xem và xử lý" aria-label={'Xử lý ' + item.code}
                onClick={() => onSelectFeedback(item)} icon={<RightOutlined />} />,
        },
    ];
}
