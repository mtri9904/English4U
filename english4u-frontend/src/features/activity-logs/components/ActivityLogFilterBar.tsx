import { ACTION_CONFIGS, SUBSYSTEM_CONFIGS } from '../constants/activityLog.constants';
import React from 'react';
import { Input, Select, DatePicker, Button, Segmented } from 'antd';
import {
    SearchOutlined,
    ClearOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';

interface ActivityLogFilterBarProps {
    total?: number;
    search: string;
    onSearchChange: (val: string) => void;
    subsystem?: string;
    onSubsystemChange: (val?: string) => void;
    action?: string;
    onActionChange: (val?: string) => void;
    dateRange: [Dayjs | null, Dayjs | null] | null;
    onDateRangeChange: (dates: [Dayjs | null, Dayjs | null] | null) => void;
    onReset: () => void;
}

export const ActivityLogFilterBar: React.FC<ActivityLogFilterBarProps> = ({
    total,
    search,
    onSearchChange,
    subsystem,
    onSubsystemChange,
    action,
    onActionChange,
    dateRange,
    onDateRangeChange,
    onReset,
}) => {
    const [start, end] = dateRange ?? [null, null];
    const today = dayjs();
    const period = !start && !end ? 'all' : end?.isSame(today, 'day') && start?.isSame(today, 'day') ? 'today'
        : end?.isSame(today, 'day') && start?.isSame(today.subtract(6, 'day'), 'day') ? 'week' : 'custom';
    return <>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
            <h2 className="text-lg font-bold tracking-tight" aria-live="polite">
                {total == null ? 'Hoạt động' : total.toLocaleString('vi-VN') + ' hoạt động'}
            </h2>
            <Segmented size={period === 'custom' ? 'small' : 'middle'} aria-label="Khoảng thời gian" value={period} options={[
                { value: 'all', label: 'Tất cả' }, { value: 'today', label: 'Hôm nay' },
                { value: 'week', label: '7 ngày qua' },
                ...(period === 'custom' ? [{ value: 'custom', label: 'Tùy chọn' }] : []),
            ]} onChange={value => {
                const now = dayjs();
                if (value !== 'custom') onDateRangeChange(value === 'all' ? null : [value === 'today' ? now : now.subtract(6, 'day'), now]);
            }} />
        </div>
        <div className="interaction-filters">
            <Input size="large" allowClear prefix={<SearchOutlined />} value={search}
                aria-label="Tìm nhật ký" placeholder="Tìm mô tả, người dùng, đối tượng" onChange={e => onSearchChange(e.target.value)} />
            <Select size="large" allowClear aria-label="Phân hệ" placeholder="Tất cả phân hệ" value={subsystem}
                onChange={onSubsystemChange} options={Object.values(SUBSYSTEM_CONFIGS).map(({ key, label }) => ({ value: key, label }))} />
            <Select size="large" allowClear aria-label="Hành động" placeholder="Tất cả hành động" value={action}
                onChange={onActionChange} options={Object.values(ACTION_CONFIGS).map(({ key, label }) => ({ value: key, label }))} />
            <div className="flex min-w-0 flex-[1_1_330px] flex-wrap items-center gap-2">
                <div className="grid min-w-0 flex-[1_1_230px] grid-cols-2 gap-2">
                    <DatePicker size="large" className="text-sm" format="DD/MM/YYYY" aria-label="Từ ngày" placeholder="Từ ngày" value={start}
                        maxDate={end ?? dayjs()} onChange={date => onDateRangeChange([date, end])} />
                    <DatePicker size="large" className="text-sm" format="DD/MM/YYYY" aria-label="Đến ngày" placeholder="Đến ngày" value={end}
                        minDate={start ?? undefined} maxDate={dayjs()} onChange={date => onDateRangeChange([start, date])} />
                </div>
                <Button type="text" icon={<ClearOutlined />} onClick={onReset}>Xóa lọc</Button>
            </div>
        </div>
    </>;
};
