import React, { useMemo } from 'react';
import { Table } from 'antd';
import { createTablePagination } from '@/components/AppPagination';
import { createAiCatalogColumns } from '../../configs/aiCatalog.columns';
import type { GeminiModelDto, AiFeatureConfigDto } from '../../types/aiSettings.types';

export interface AiCatalogTableProps {
    models: GeminiModelDto[];
    features: AiFeatureConfigDto[];
    isLoading: boolean;
    page: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (page: number, pageSize: number) => void;
}

export const AiCatalogTable: React.FC<AiCatalogTableProps> = ({
    models,
    features,
    isLoading,
    page,
    pageSize,
    totalItems,
    onPageChange,
}) => {
    const columns = useMemo(() => createAiCatalogColumns(features), [features]);

    return (
        <Table
            columns={columns}
            dataSource={models}
            rowKey="id"
            loading={isLoading}
            pagination={createTablePagination({
                variant: 'admin',
                current: page,
                pageSize,
                total: totalItems,
                onChange: onPageChange,
                entityLabel: 'model',
            })}
            size="middle"
            tableLayout="fixed"
            className="ai-catalog"
            locale={{ emptyText: isLoading ? 'Đang tải…' : 'Không tìm thấy model phù hợp.' }}
        />
    );
};
