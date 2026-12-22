import type { ColumnsType } from 'antd/es/table';
import { Avatar, Badge, Button, Tag, Dropdown } from 'antd';
import {
    DeleteOutlined,
    EyeOutlined,
    MoreOutlined, LockOutlined, UnlockOutlined,
} from '@ant-design/icons';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import type { UserOverviewDto } from '../types/user.types';
import { getRoleVisual } from '../utils/student.utils';

export interface CreateStudentColumnsOptions {
    onViewQuick: (id: string) => void;
    onToggleStatus: (id: string, isActive: boolean) => void;
    onDelete: (id: string, email: string) => void;
    isToggleUpdating: boolean;
}

export const createStudentColumns = ({
    onViewQuick,
    onToggleStatus,
    onDelete,
    isToggleUpdating,
}: CreateStudentColumnsOptions): ColumnsType<UserOverviewDto> => [
    {
        title: 'Tài khoản', key: 'student',
        render: (_, user) => <div className="interaction-person">
            <Avatar src={user.avatarUrl} size={40} style={{ color: '#1756c9', background: '#e6efff' }}>
                {(user.displayName || user.email).charAt(0).toUpperCase()}
            </Avatar>
            <div className="interaction-text">
                <button type="button" onClick={() => onViewQuick(user.id)}>{user.displayName || 'Chưa đặt tên'}</button>
                <small>{user.email}</small>
            </div>
        </div>,
    },
    {
        title: 'Vai trò', key: 'role', width: '16%',
        render: (_, user) => {
            const role = getRoleVisual(user.roleName);
            return <Tag bordered={false} style={{ paddingInline: 9, borderRadius: 7, fontWeight: 550, whiteSpace: 'normal', background: role.bg, color: role.color }}>{role.label}</Tag>;
        },
    },
    {
        title: 'Trạng thái', key: 'status', width: '16%',
        render: (_, user) => <Badge status={!user.isActive ? 'error' : user.isOnline ? 'success' : 'default'}
                text={!user.isActive ? 'Đã khóa' : user.isOnline ? 'Trực tuyến' : 'Ngoại tuyến'} />,
    },
    {
        title: 'Điểm TB', key: 'score', width: '12%',
        render: (_, user) => <strong className="tabular-nums"><span className="@[921px]:hidden text-[13px] font-medium text-slate-600">Điểm TB · </span>{user.averageScore > 0 ? user.averageScore.toFixed(1) + ' Band' : '—'}</strong>,
    },
    {
        title: 'Hoạt động gần nhất', key: 'time', width: '19%',
        render: (_, user) => <span className="text-[13px] text-slate-600 tabular-nums">
            <span className="@[921px]:hidden">Hoạt động gần nhất · </span>{formatDateTimeToMinute(user.lastSeenAt) || 'Chưa hoạt động'}
        </span>,
    },
    {
        title: '', key: 'actions', width: 100,
        render: (_, user) => <div className="flex">
            <Button type="text" title="Xem hồ sơ" aria-label={'Xem hồ sơ ' + user.email}
                icon={<EyeOutlined />} onClick={() => onViewQuick(user.id)} />
            <Dropdown trigger={['click']} placement="bottomRight" menu={{ items: [
                { key: 'lock', disabled: isToggleUpdating, icon: user.isActive ? <LockOutlined /> : <UnlockOutlined />,
                    label: user.isActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản', onClick: () => onToggleStatus(user.id, user.isActive) },
                { key: 'delete', danger: true, icon: <DeleteOutlined />, label: 'Xóa tài khoản', onClick: () => onDelete(user.id, user.email) },
            ] }}>
                <Button type="text" aria-label={'Thao tác với ' + user.email} icon={<MoreOutlined />} />
            </Dropdown>
        </div>,
    },
];
