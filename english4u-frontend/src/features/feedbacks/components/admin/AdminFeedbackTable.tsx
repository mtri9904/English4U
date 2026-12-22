import React, { useMemo } from 'react';
import { Empty, Table } from 'antd';
import { createTablePagination } from '@/components/AppPagination';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import type { FeedbackListItem, FeedbackPagedResult } from '../../types/feedback.types';
import { createFeedbackColumns } from '../../configs/feedback.columns';

interface AdminFeedbackTableProps {
    pagedData?: FeedbackPagedResult;
    isLoading: boolean;
    page: number;
    pageSize: number;
    onPageChange: (page: number, pageSize: number) => void;
    onSelectFeedback: (item: FeedbackListItem) => void;
}

export const AdminFeedbackTable: React.FC<AdminFeedbackTableProps> = ({
    pagedData,
    isLoading,
    page,
    pageSize,
    onPageChange,
    onSelectFeedback,
}) => {
    const columns = useMemo(
        () => createFeedbackColumns({ onSelectFeedback }),
        [onSelectFeedback]
    );

    return (
            <Table
                columns={columns}
                dataSource={pagedData?.items ?? []}
                rowKey="id"
                loading={isLoading}
                tableLayout="fixed"
                pagination={{ ...createTablePagination({
                    current: page,
                    pageSize: pageSize,
                    total: pagedData?.totalCount ?? 0,
                    onChange: onPageChange,
                    entityLabel: 'phản hồi',
                    showSizeChanger: true,
                }), locale: { items_per_page: '/ trang' }, showTotal: undefined }}
                locale={{
                    emptyText: (
                        <Empty
                            image={APP_EMPTY_IMAGE}
                            imageStyle={{ height: 88 }}
                            description="Không có phản hồi nào phù hợp"
                        />
                    ),
                }}
                className="interaction-table feedback-table" size="middle"
            />
    );
};

