import React from 'react';
import { Input, Select, Switch } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

export interface AiCatalogFilterBarProps {
    searchText: string;
    selectedCategory: string;
    onlyActiveFeatures: boolean;
    categories: string[];
    totalItems: number;
    onSearchChange: (value: string) => void;
    onCategoryChange: (value: string) => void;
    onOnlyActiveChange: (value: boolean) => void;
}

export const AiCatalogFilterBar: React.FC<AiCatalogFilterBarProps> = ({
    searchText,
    selectedCategory,
    onlyActiveFeatures,
    categories,
    totalItems,
    onSearchChange,
    onCategoryChange,
    onOnlyActiveChange,
}) => {
    return <>
        <div className="flex flex-wrap items-center gap-3">
            <Input size="large" allowClear prefix={<SearchOutlined />} value={searchText} onChange={e => onSearchChange(e.target.value)}
                aria-label="Tìm model" placeholder="Tìm theo tên hoặc mã model" style={{ flex: '1 1 240px' }} />
            <Select size="large" aria-label="Loại model" value={selectedCategory} onChange={onCategoryChange}
                style={{ flex: '1 1 190px', minWidth: 0 }} options={[{ label: 'Tất cả phân loại', value: 'all' }, ...categories.map(value => ({ value, label: value }))]} />
            <label className="flex items-center gap-2"><Switch aria-label="Chỉ model đang dùng" checked={onlyActiveFeatures} onChange={onOnlyActiveChange} />Đang dùng</label>
        </div>
        <p className="text-[13px] text-slate-600"><strong>{totalItems} model</strong> · Hạn mức Google cấp theo phút (RPM là số yêu cầu, TPM là số token) và theo ngày (RPD là số yêu cầu). Dấu — nghĩa là chưa có dữ liệu.</p>
    </>;
};
