import React from 'react';
import { Row, Col, Card, Statistic, Skeleton } from 'antd';
import {
    HistoryOutlined,
    ThunderboltOutlined,
    SafetyCertificateOutlined,
    CloudServerOutlined,
} from '@ant-design/icons';
import type { ActivityLogStats } from '../types/activityLog.types';

interface ActivityLogStatsRowProps {
    stats?: ActivityLogStats;
    isLoading?: boolean;
}

export const ActivityLogStatsRow: React.FC<ActivityLogStatsRowProps> = ({
    stats,
    isLoading = false,
}) => {
    return (
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            <Col xs={24} sm={12} lg={6}>
                <Card
                    bordered={false}
                    style={{
                        borderRadius: 12,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                    }}
                    styles={{ body: { padding: '16px 20px' } }}
                >
                    {isLoading ? (
                        <Skeleton active paragraph={{ rows: 1 }} />
                    ) : (
                        <Statistic
                            title={<span style={{ color: '#64748b', fontSize: '0.85rem' }}>Tổng hoạt động Quản trị</span>}
                            value={stats?.totalLogs ?? 0}
                            prefix={<HistoryOutlined style={{ color: '#2563eb', marginRight: 6 }} />}
                            valueStyle={{ color: '#0f172a', fontWeight: 700, fontSize: '1.6rem' }}
                        />
                    )}
                </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
                <Card
                    bordered={false}
                    style={{
                        borderRadius: 12,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                    }}
                    styles={{ body: { padding: '16px 20px' } }}
                >
                    {isLoading ? (
                        <Skeleton active paragraph={{ rows: 1 }} />
                    ) : (
                        <Statistic
                            title={<span style={{ color: '#64748b', fontSize: '0.85rem' }}>Hoạt động hôm nay</span>}
                            value={stats?.todayLogs ?? 0}
                            prefix={<ThunderboltOutlined style={{ color: '#16a34a', marginRight: 6 }} />}
                            valueStyle={{ color: '#16a34a', fontWeight: 700, fontSize: '1.6rem' }}
                        />
                    )}
                </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
                <Card
                    bordered={false}
                    style={{
                        borderRadius: 12,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                    }}
                    styles={{ body: { padding: '16px 20px' } }}
                >
                    {isLoading ? (
                        <Skeleton active paragraph={{ rows: 1 }} />
                    ) : (
                        <Statistic
                            title={<span style={{ color: '#64748b', fontSize: '0.85rem' }}>Thao tác Quản trị viên</span>}
                            value={stats?.adminActions ?? 0}
                            prefix={<SafetyCertificateOutlined style={{ color: '#7c3aed', marginRight: 6 }} />}
                            valueStyle={{ color: '#7c3aed', fontWeight: 700, fontSize: '1.6rem' }}
                        />
                    )}
                </Card>
            </Col>

            <Col xs={24} sm={12} lg={6}>
                <Card
                    bordered={false}
                    style={{
                        borderRadius: 12,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                    }}
                    styles={{ body: { padding: '16px 20px' } }}
                >
                    {isLoading ? (
                        <Skeleton active paragraph={{ rows: 1 }} />
                    ) : (
                        <Statistic
                            title={<span style={{ color: '#64748b', fontSize: '0.85rem' }}>Tác vụ Hệ thống</span>}
                            value={stats?.systemActions ?? 0}
                            prefix={<CloudServerOutlined style={{ color: '#0891b2', marginRight: 6 }} />}
                            valueStyle={{ color: '#0891b2', fontWeight: 700, fontSize: '1.6rem' }}
                        />
                    )}
                </Card>
            </Col>
        </Row>
    );
};
