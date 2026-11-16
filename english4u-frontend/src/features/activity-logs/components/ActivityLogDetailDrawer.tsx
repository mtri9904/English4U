import React from 'react';
import { Drawer, Tag, Space, Divider, Typography, Card, Spin } from 'antd';
import {
    UserOutlined,
    GlobalOutlined,
    ClockCircleOutlined,
    AppstoreOutlined,
    FileTextOutlined,
    ApartmentOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ActivityLogDetail } from '../types/activityLog.types';
import { getSubsystemConfig, getActionConfig } from '../constants/activityLog.constants';

const { Text, Paragraph } = Typography;

interface ActivityLogDetailDrawerProps {
    open: boolean;
    onClose: () => void;
    logDetail?: ActivityLogDetail | null;
    isLoading?: boolean;
}

const formatJsonPretty = (rawJson?: string | null): string => {
    if (!rawJson) return '';
    try {
        const parsed = JSON.parse(rawJson);
        return JSON.stringify(parsed, null, 2);
    } catch {
        return rawJson;
    }
};

export const ActivityLogDetailDrawer: React.FC<ActivityLogDetailDrawerProps> = ({
    open,
    onClose,
    logDetail,
    isLoading = false,
}) => {
    if (!logDetail) return null;

    const subsystemConfig = getSubsystemConfig(logDetail.subsystem);
    const actionConfig = getActionConfig(logDetail.action);
    const formattedCreatedAt = dayjs(logDetail.createdAt).format('DD/MM/YYYY HH:mm:ss');

    const formattedOldJson = formatJsonPretty(logDetail.oldValuesJson);
    const formattedNewJson = formatJsonPretty(logDetail.newValuesJson);

    return (
        <Drawer
            title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ApartmentOutlined style={{ color: '#2563eb', fontSize: '1.2rem' }} />
                    <div>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>
                            Rà soát chi tiết hoạt động
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>
                            Mã bản ghi: <Text copyable style={{ fontSize: '0.75rem' }}>{logDetail.id}</Text>
                        </div>
                    </div>
                </div>
            }
            placement="right"
            width={720}
            onClose={onClose}
            open={open}
            styles={{ body: { padding: '20px 24px' } }}
        >
            {isLoading ? (
                <div style={{ display: 'grid', placeItems: 'center', minHeight: 300 }}>
                    <Spin size="large" />
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    {/* Header Summary Card */}
                    <Card
                        bordered={false}
                        style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 12,
                        }}
                        styles={{ body: { padding: '16px 20px' } }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                            <Space size={8}>
                                <span
                                    style={{
                                        display: 'inline-block',
                                        padding: '4px 12px',
                                        borderRadius: 6,
                                        fontSize: '0.82rem',
                                        fontWeight: 600,
                                        color: subsystemConfig.color,
                                        background: subsystemConfig.bg,
                                        border: `1px solid ${subsystemConfig.border}`,
                                    }}
                                >
                                    Phân hệ: {subsystemConfig.label}
                                </span>

                                <span
                                    style={{
                                        display: 'inline-block',
                                        padding: '4px 12px',
                                        borderRadius: 6,
                                        fontSize: '0.82rem',
                                        fontWeight: 600,
                                        color: actionConfig.color,
                                        background: actionConfig.bg,
                                        border: `1px solid ${actionConfig.border}`,
                                    }}
                                >
                                    {actionConfig.label}
                                </span>

                                <span
                                    style={{
                                        display: 'inline-block',
                                        padding: '3px 10px',
                                        borderRadius: 6,
                                        fontSize: '0.78rem',
                                        fontWeight: 600,
                                        color: '#0d9488',
                                        background: '#f0fdfa',
                                        border: '1px solid #99f6e4',
                                    }}
                                >
                                    {logDetail.changesCount} trường thay đổi
                                </span>
                            </Space>

                            <Space size={6} style={{ color: '#64748b', fontSize: '0.82rem' }}>
                                <ClockCircleOutlined />
                                <span>{formattedCreatedAt}</span>
                            </Space>
                        </div>

                        <Divider style={{ margin: '14px 0' }} />

                        <div style={{ fontSize: '0.9rem', color: '#1e293b', lineHeight: 1.5 }}>
                            <strong style={{ color: '#0f172a' }}>Mô tả:</strong> {logDetail.description}
                        </div>
                    </Card>

                    {/* Metadata Details Card */}
                    <div
                        style={{
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: 12,
                            padding: '18px 20px',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                        }}
                    >
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: 16 }}>
                            Thông tin đối tượng & tác nhân
                        </div>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                                gap: '16px 20px',
                            }}
                        >
                            {/* Người thực hiện */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Người thực hiện
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                    <div
                                        style={{
                                            width: 34,
                                            height: 34,
                                            borderRadius: '50%',
                                            background: '#eff6ff',
                                            border: '1px solid #bfdbfe',
                                            color: '#2563eb',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            flexShrink: 0,
                                        }}
                                    >
                                        <UserOutlined style={{ fontSize: '0.95rem' }} />
                                    </div>
                                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.875rem', wordBreak: 'break-word' }}>
                                            {logDetail.userName}
                                        </div>
                                        {logDetail.userEmail && (
                                            <div style={{ fontSize: '0.75rem', color: '#64748b', wordBreak: 'break-all' }}>
                                                {logDetail.userEmail}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Vai trò */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Vai trò
                                </div>
                                <div>
                                    <Tag
                                        color={logDetail.userRole === 'Admin' ? 'purple' : logDetail.userRole === 'System' ? 'default' : 'blue'}
                                        style={{ margin: 0, fontWeight: 600, fontSize: '0.8rem', padding: '2px 10px', borderRadius: 6 }}
                                    >
                                        {logDetail.userRole || 'Hệ thống'}
                                    </Tag>
                                </div>
                            </div>

                            {/* Tên đối tượng (Span 2) */}
                            <div style={{ gridColumn: 'span 2' }}>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Tên đối tượng
                                </div>
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, background: '#f8fafc', padding: '10px 12px', borderRadius: 8, border: '1px solid #f1f5f9' }}>
                                    <AppstoreOutlined style={{ color: '#2563eb', marginTop: 3, flexShrink: 0 }} />
                                    <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.875rem', wordBreak: 'break-word', lineHeight: 1.5 }}>
                                        {logDetail.targetName || 'N/A'}
                                    </span>
                                </div>
                            </div>

                            {/* Mã đối tượng (ID) */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Mã đối tượng (ID)
                                </div>
                                <code
                                    style={{
                                        fontSize: '0.8rem',
                                        background: '#f1f5f9',
                                        padding: '4px 8px',
                                        borderRadius: 6,
                                        color: '#334155',
                                        wordBreak: 'break-all',
                                        display: 'inline-block',
                                        border: '1px solid #e2e8f0',
                                    }}
                                >
                                    {logDetail.targetId || 'N/A'}
                                </code>
                            </div>

                            {/* Thuộc tính tác động */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Thuộc tính tác động
                                </div>
                                <span style={{ color: '#2563eb', fontWeight: 600, fontSize: '0.825rem', wordBreak: 'break-word' }}>
                                    {logDetail.changedProperties || 'Toàn bộ đối tượng'}
                                </span>
                            </div>

                            {/* Địa chỉ IP */}
                            <div>
                                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                    Địa chỉ IP
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', color: '#334155' }}>
                                    <GlobalOutlined style={{ color: '#64748b' }} />
                                    <span>{logDetail.ipAddress || '127.0.0.1'}</span>
                                </div>
                            </div>

                            {/* User Agent (Span 2) */}
                            {logDetail.userAgent && (
                                <div style={{ gridColumn: 'span 2' }}>
                                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                        User Agent
                                    </div>
                                    <Paragraph
                                        ellipsis={{ rows: 2, expandable: true, symbol: 'Xem thêm' }}
                                        style={{
                                            margin: 0,
                                            fontSize: '0.775rem',
                                            color: '#64748b',
                                            background: '#f8fafc',
                                            padding: '8px 12px',
                                            borderRadius: 6,
                                            border: '1px solid #f1f5f9',
                                            wordBreak: 'break-all',
                                        }}
                                    >
                                        {logDetail.userAgent}
                                    </Paragraph>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Diff / JSON Changes Viewer */}
                    <div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', marginBottom: 12 }}>
                            Dữ liệu biến động (Before / After Snapshot)
                        </div>

                        {formattedOldJson || formattedNewJson ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                                {formattedOldJson && (
                                    <div
                                        style={{
                                            border: '1px solid #fed7aa',
                                            borderRadius: 10,
                                            background: '#fffaf5',
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <div
                                            style={{
                                                padding: '8px 14px',
                                                background: '#ffedd5',
                                                borderBottom: '1px solid #fed7aa',
                                                fontWeight: 600,
                                                fontSize: '0.8rem',
                                                color: '#c2410c',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 6,
                                            }}
                                        >
                                            <FileTextOutlined /> Dữ liệu trước thay đổi (Old Values)
                                        </div>
                                        <pre
                                            style={{
                                                margin: 0,
                                                padding: '12px 14px',
                                                fontSize: '0.8rem',
                                                maxHeight: 240,
                                                overflowY: 'auto',
                                                fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                                                color: '#7c2d12',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word',
                                            }}
                                        >
                                            {formattedOldJson}
                                        </pre>
                                    </div>
                                )}

                                {formattedNewJson && (
                                    <div
                                        style={{
                                            border: '1px solid #bbf7d0',
                                            borderRadius: 10,
                                            background: '#f0fdf4',
                                            overflow: 'hidden',
                                        }}
                                    >
                                        <div
                                            style={{
                                                padding: '8px 14px',
                                                background: '#dcfce7',
                                                borderBottom: '1px solid #bbf7d0',
                                                fontWeight: 600,
                                                fontSize: '0.8rem',
                                                color: '#15803d',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 6,
                                            }}
                                        >
                                            <FileTextOutlined /> Dữ liệu sau thay đổi (New Values)
                                        </div>
                                        <pre
                                            style={{
                                                margin: 0,
                                                padding: '12px 14px',
                                                fontSize: '0.8rem',
                                                maxHeight: 280,
                                                overflowY: 'auto',
                                                fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                                                color: '#14532d',
                                                whiteSpace: 'pre-wrap',
                                                wordBreak: 'break-word',
                                            }}
                                        >
                                            {formattedNewJson}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <Card
                                style={{
                                    borderRadius: 8,
                                    border: '1px dashed #cbd5e1',
                                    textAlign: 'center',
                                    padding: '16px',
                                    color: '#64748b',
                                }}
                            >
                                Không có chi tiết thay đổi dữ liệu dạng JSON cho bản ghi này.
                            </Card>
                        )}
                    </div>
                </div>
            )}
        </Drawer>
    );
};
