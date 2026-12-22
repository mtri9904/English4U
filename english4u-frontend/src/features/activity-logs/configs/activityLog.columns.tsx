import type { ColumnsType } from 'antd/es/table';
import { Avatar, Tag, Button } from 'antd';
import { CloudServerOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ActivityLogListItem } from '../types/activityLog.types';
import { getSubsystemConfig, getActionConfig } from '../constants/activityLog.constants';

export interface CreateActivityLogColumnsOptions {
    onViewDetail: (log: ActivityLogListItem) => void;
}

export const createActivityLogColumns = ({
    onViewDetail,
}: CreateActivityLogColumnsOptions): ColumnsType<ActivityLogListItem> => [
    {
        title: 'Hoạt động', key: 'action', width: '17%',
        render: (_, log) => {
            const action = getActionConfig(log.action);
            return <div>
                <Tag style={{ background: action.bg, borderColor: action.border, fontWeight: 600, borderRadius: 7, color: '#233955', whiteSpace: 'normal' }}>
                    {action.label}
                </Tag>
                <small>{getSubsystemConfig(log.subsystem).label}</small>
            </div>;
        },
    },
    {
        title: 'Đối tượng và mô tả', key: 'target',
        render: (_, log) => <div className="interaction-text">
            <button type="button" title={log.targetName || log.description} onClick={() => onViewDetail(log)}>
                {log.targetName || log.description || 'Xem hoạt động'}
            </button>
            {log.targetName && log.description && <p>{log.description}</p>}
            {log.changesCount > 0 && <small className="line-clamp-1" title={log.changedProperties ?? undefined}>
                {log.changesCount} trường thay đổi{log.changedProperties && ' · ' + log.changedProperties}
            </small>}
        </div>,
    },
    {
        title: 'Người thực hiện', key: 'actor', width: '25%',
        render: (_, log) => <div className="interaction-person">
            <Avatar size={36} style={{ background: '#eeedfc', color: '#483b94' }}
                icon={log.userRole === 'System' ? <CloudServerOutlined /> : undefined}>
                {log.userRole !== 'System' && (log.userName || '?').charAt(0).toUpperCase()}
            </Avatar>
            <div>
                <strong>{log.userName || (log.userRole === 'System' ? 'Hệ thống' : 'Không xác định')}</strong>
                <small>{log.userEmail || log.userRole}</small>
            </div>
        </div>,
    },
    {
        title: 'Thời gian', key: 'time', width: 132,
        render: (_, log) => <time dateTime={log.createdAt} className="tabular-nums">
            {dayjs(log.createdAt).format('HH:mm:ss')} <small>{dayjs(log.createdAt).format('DD/MM/YYYY')}</small>
        </time>,
    },
    {
        title: '', key: 'detail', width: 60,
        render: (_, log) => <Button type="text" icon={<RightOutlined />} aria-label={'Xem chi tiết ' + log.action}
            onClick={() => onViewDetail(log)} />,
    },
];
