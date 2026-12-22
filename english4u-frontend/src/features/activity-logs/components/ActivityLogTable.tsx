import React, { useMemo } from 'react';
import { Table, Empty } from 'antd';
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
        <Table<ActivityLogListItem>
            rowKey="id"
            columns={columns}
            dataSource={logs}
            loading={isLoading}
            size="middle" className="interaction-table activity-table" tableLayout="fixed"
            pagination={{ ...createTablePagination({
                current: pageNumber,
                pageSize: pageSize,
                total: totalCount,
                onChange: onPageChange,
                entityLabel: 'hoạt động',
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50', '100'],
            }), locale: { items_per_page: '/ trang' }, showTotal: undefined }}
            locale={{
                emptyText: <Empty description="Không có nhật ký hoạt động phù hợp" image={APP_EMPTY_IMAGE} imageStyle={{ height: 90 }} />,
            }}
            style={{
                borderRadius: 8,
                overflow: 'hidden',
            }}
        />
    );
};
