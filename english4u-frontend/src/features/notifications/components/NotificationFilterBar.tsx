import { Button, Input, Select } from 'antd';
import { ClearOutlined, SearchOutlined } from '@ant-design/icons';
import { ROLE_OPTIONS, type RoleFilter } from '../constants/notification.constants';

interface Props {
    search: string;
    roleFilter: RoleFilter;
    onSearchChange: (value: string) => void;
    onRoleChange: (value: RoleFilter) => void;
    onReset: () => void;
}

export function NotificationFilterBar({ search, roleFilter, onSearchChange, onRoleChange, onReset }: Props) {
    return <div className="interaction-filters">
        <Input size="large" allowClear prefix={<SearchOutlined />} value={search} aria-label="Tìm thông báo"
            placeholder="Tìm tiêu đề, nội dung, tên hoặc email" onChange={event => onSearchChange(event.target.value)} />
        <Select size="large" aria-label="Vai trò người nhận" value={roleFilter} options={ROLE_OPTIONS} onChange={onRoleChange} />
        <Button type="text" icon={<ClearOutlined />} onClick={onReset}>Xóa lọc</Button>
    </div>;
}
