import type { ColumnsType } from 'antd/es/table';
import { Tag, Tooltip, Button } from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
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
        title: 'Thời gian',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: 140,
        render: (val: string) => {
            const date = dayjs(val);
            return (
                <span style={{ fontSize: '0.8rem', color: '#475569', whiteSpace: 'nowrap' }}>
                    {date.isValid() ? date.format('DD/MM/YYYY HH:mm') : val}
                </span>
            );
        },
    },
    {
        title: 'Người thực hiện',
        dataIndex: 'userName',
        key: 'userName',
        width: 200,
        render: (_: unknown, record: ActivityLogListItem) => {
            const isSystem =
                record.userName.toLowerCase() === 'hệ thống' ||
                record.userRole?.toLowerCase() === 'system' ||
                !record.userEmail;

            if (isSystem) {
                return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                            style={{
                                fontWeight: 500,
                                color: '#334155',
                                fontSize: '0.85rem',
                            }}
                        >
                            {record.userName || 'Hệ thống'}
                        </span>
                    </div>
                );
            }

            return (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.85rem' }}>
                        {record.userName}
                    </span>
                    {record.userEmail && (
                        <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                            {record.userEmail}
                        </span>
                    )}
                </div>
            );
        },
    },
    {
        title: 'Phân hệ',
        dataIndex: 'subsystem',
        key: 'subsystem',
        width: 130,
        render: (subsystem: string) => {
            const config = getSubsystemConfig(subsystem);
            return (
                <span
                    style={{
                        display: 'inline-block',
                        padding: '3px 10px',
                        borderRadius: 6,
                        fontSize: '0.78rem',
                        fontWeight: 500,
                        color: config.color,
                        background: config.bg,
                        border: `1px solid ${config.border}`,
                        whiteSpace: 'nowrap',
                        maxWidth: 140,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    }}
                    title={subsystem}
                >
                    {config.label}
                </span>
            );
        },
    },
    {
        title: 'Hành động',
        dataIndex: 'action',
        key: 'action',
        width: 110,
        render: (action: string) => {
            const config = getActionConfig(action);
            return (
                <span
                    style={{
                        display: 'inline-block',
                        padding: '3px 10px',
                        borderRadius: 6,
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: config.color,
                        background: config.bg,
                        border: `1px solid ${config.border}`,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {config.label}
                </span>
            );
        },
    },
    {
        title: 'Đối tượng',
        dataIndex: 'targetName',
        key: 'targetName',
        width: 180,
        render: (targetName: string, record: ActivityLogListItem) => {
            const display = targetName || record.targetId || 'N/A';
            return (
                <Tooltip title={display} placement="topLeft">
                    <span
                        style={{
                            color: '#1e293b',
                            fontWeight: 500,
                            fontSize: '0.82rem',
                            display: 'inline-block',
                            maxWidth: 170,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {display}
                    </span>
                </Tooltip>
            );
        },
    },
    {
        title: 'Thuộc tính / Metadata',
        dataIndex: 'changedProperties',
        key: 'changedProperties',
        width: 150,
        render: (changedProperties: string | null | undefined) => {
            if (!changedProperties) {
                return <span style={{ color: '#cbd5e1', fontSize: '0.8rem' }}>—</span>;
            }

            const parts = changedProperties.split(',').map((p) => p.trim());
            const mainProp = parts[0];
            const extraCount = parts.length > 1 ? parts.length - 1 : 0;

            return (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    <Tag
                        bordered={false}
                        style={{
                            margin: 0,
                            fontSize: '0.75rem',
                            background: '#f1f5f9',
                            color: '#334155',
                            borderRadius: 4,
                            padding: '1px 6px',
                            maxWidth: 100,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                        title={mainProp}
                    >
                        {mainProp}
                    </Tag>
                    {extraCount > 0 && (
                        <Tag
                            bordered={false}
                            style={{
                                margin: 0,
                                fontSize: '0.72rem',
                                background: '#e2e8f0',
                                color: '#475569',
                                borderRadius: 4,
                                padding: '1px 5px',
                                fontWeight: 600,
                            }}
                        >
                            +{extraCount}
                        </Tag>
                    )}
                </div>
            );
        },
    },
    {
        title: 'Mô tả thay đổi',
        dataIndex: 'description',
        key: 'description',
        width: 280,
        ellipsis: true,
        render: (desc: string) => (
            <Tooltip title={desc} placement="topLeft">
                <span
                    style={{
                        fontSize: '0.82rem',
                        color: '#334155',
                        display: 'block',
                        maxWidth: 260,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {desc}
                </span>
            </Tooltip>
        ),
    },
    {
        title: 'Biến động',
        dataIndex: 'changesCount',
        key: 'changesCount',
        width: 100,
        align: 'center',
        render: (count: number) => {
            const total = Math.max(1, count || 1);
            return (
                <span
                    style={{
                        display: 'inline-block',
                        padding: '2px 8px',
                        borderRadius: 6,
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: '#0d9488',
                        background: '#f0fdfa',
                        border: '1px solid #99f6e4',
                        whiteSpace: 'nowrap',
                    }}
                >
                    {total} trường
                </span>
            );
        },
    },
    {
        title: 'Rà soát',
        key: 'action_view',
        width: 75,
        align: 'center',
        render: (_: unknown, record: ActivityLogListItem) => (
            <Tooltip title="Xem chi tiết rà soát">
                <Button
                    type="text"
                    size="small"
                    icon={<FileSearchOutlined style={{ fontSize: '1.05rem', color: '#475569' }} />}
                    onClick={() => onViewDetail(record)}
                    style={{
                        borderRadius: 6,
                    }}
                />
            </Tooltip>
        ),
    },
];
