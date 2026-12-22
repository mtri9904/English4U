import { Button, Input, Select } from 'antd';
import { ClearOutlined, SearchOutlined } from '@ant-design/icons';
import { FEEDBACK_TYPES, FEEDBACK_PRIORITIES } from '../../constants/feedback.constants';

interface Props {
    filters: { type: string; priority: string };
    setFilter: (key: 'type' | 'priority' | 'search', value: string) => void;
    getSearchInputValue: (key: 'search') => string;
    onReset: () => void;
}

export function AdminFeedbackFilterBar({ filters, setFilter, getSearchInputValue, onReset }: Props) {
    return <div className="interaction-filters">
        <Input size="large" allowClear prefix={<SearchOutlined />} aria-label="Tìm phản hồi"
            placeholder="Tìm tiêu đề hoặc mã phản hồi" value={getSearchInputValue('search')}
            onChange={event => setFilter('search', event.target.value)} />
        <Select size="large" aria-label="Phân loại" value={filters.type} onChange={value => setFilter('type', value)}
            options={[{ label: 'Tất cả phân loại', value: 'ALL' }, ...Object.entries(FEEDBACK_TYPES).map(([value, item]) => ({ value, label: item.label }))]} />
        <Select size="large" aria-label="Mức ưu tiên" value={filters.priority} onChange={value => setFilter('priority', value)}
            options={[{ label: 'Tất cả mức độ', value: 'ALL' }, ...Object.entries(FEEDBACK_PRIORITIES).map(([value, item]) => ({ value, label: item.label }))]} />
        <Button type="text" icon={<ClearOutlined />} onClick={onReset}>Xóa lọc</Button>
    </div>;
}
