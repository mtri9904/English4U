import React, { useMemo } from 'react';
import { Table, Empty, Card } from 'antd';
import type { ActivityLogListItem } from '../types/activityLog.types';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { createTablePagination } from '@/components/AppPagination';
import { createActivityLogColumns } from '../configs/activityLog.columns';

interface ActivityLogTableProps {
    logs: ActivityLogListItem[];
    totalCount: number;
    pageNumber: number;
    pageSize: number;
    isLoading?: boolean;
    onPageChange: (page: number, size: number) => void;
    onViewDetail: (log: ActivityLogListItem) => void;
}

export const ActivityLogTable: React.FC<ActivityLogTableProps> = ({
    logs,
    totalCount,
    pageNumber,
    pageSize,
    isLoading = false,
    onPageChange,
    onViewDetail,
}) => {
    const columns = useMemo(
        () => createActivityLogColumns({ onViewDetail }),
        [onViewDetail]
    );

    return (
        <Card
            bordered={false}
            style={{
                borderRadius: 12,
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
            }}
            styles={{ body: { padding: '16px' } }}
        >
            <Table<ActivityLogListItem>
                rowKey="id"
                columns={columns}
                dataSource={logs}
                loading={isLoading}
                scroll={{ x: 'max-content' }}
                pagination={createTablePagination({
                    current: pageNumber,
                    pageSize: pageSize,
                    total: totalCount,
                    onChange: onPageChange,
                    entityLabel: 'hoạt động',
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50', '100'],
                })}
                locale={{
                    emptyText: <Empty description="Không có nhật ký hoạt động phù hợp" image={APP_EMPTY_IMAGE} imageStyle={{ height: 90 }} />,
                }}
                style={{
                    borderRadius: 8,
                    overflow: 'hidden',
                }}
            />
        </Card>
    );
};
