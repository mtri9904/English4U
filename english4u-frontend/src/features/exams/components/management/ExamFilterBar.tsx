import React from 'react';
import { Button, Input, Select } from 'antd';
import { ClearOutlined, SearchOutlined } from '@ant-design/icons';

export type PublishFilter = 'ALL' | 'PUBLISHED' | 'DRAFT';

interface ExamFilterBarProps {
    searchText: string;
    onSearchTextChange: (text: string) => void;
    filterSkill: string;
    onFilterSkillChange: (skill: string) => void;
    skillFilterOptions: string[];
    publishFilter: PublishFilter;
    onPublishFilterChange: (filter: PublishFilter) => void;
    hasActiveFilter: boolean;
    onResetFilters: () => void;
}

export const ExamFilterBar: React.FC<ExamFilterBarProps> = ({
    searchText,
    onSearchTextChange,
    filterSkill,
    onFilterSkillChange,
    skillFilterOptions,
    publishFilter,
    onPublishFilterChange,
    hasActiveFilter,
    onResetFilters,
}) => {
    return (
        <div className="mb-4 grid gap-3 @[420px]:grid-cols-2 @[750px]:grid-cols-[1fr_160px_170px_auto]">
            <Input
                size="large"
                value={searchText}
                onChange={(event) => onSearchTextChange(event.target.value)}
                allowClear
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                placeholder="Tìm theo tên đề hoặc mô tả..."
                aria-label="Tìm đề thi"
                className="@[420px]:col-span-2 @[750px]:col-span-1"
            />

            <Select
                size="large"
                value={filterSkill}
                onChange={onFilterSkillChange}
                aria-label="Kỹ năng"
                options={[
                    { value: 'ALL', label: 'Tất cả kỹ năng' },
                    ...skillFilterOptions.map((skill) => ({
                        value: skill,
                        label: skill[0] + skill.slice(1).toLowerCase(),
                    })),
                ]}
            />
            <Select
                size="large"
                value={publishFilter}
                onChange={(value: PublishFilter) => onPublishFilterChange(value)}
                aria-label="Trạng thái xuất bản"
                options={[
                    { value: 'ALL', label: 'Tất cả trạng thái' },
                    { value: 'PUBLISHED', label: 'Đã xuất bản' },
                    { value: 'DRAFT', label: 'Bản nháp' },
                ]}
            />
            <Button
                size="large"
                icon={<ClearOutlined />}
                onClick={onResetFilters}
                disabled={!hasActiveFilter}
                type="text"
                className="@[420px]:col-span-2 @[750px]:col-span-1"
            >
                Xóa lọc
            </Button>
        </div>
    );
};

