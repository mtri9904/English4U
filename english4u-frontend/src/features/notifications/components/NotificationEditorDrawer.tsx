import React from 'react';
import { Form, Input, Select, Segmented, Avatar, Button, type FormInstance } from 'antd';
import { NoticeHeading, NoticeMessage, NoticeRecipient } from './NotificationPresentation';
import type { NotificationListItemDto } from '../types/notification.types';
import { TeamOutlined, UserOutlined, SendOutlined, DeleteOutlined, CheckOutlined } from '@ant-design/icons';
import { AppDrawer } from '@/components/AppDrawer';
import type { EditorMode, NotificationFormValues } from '../constants/notification.constants';
import { DEFAULT_FORM, ROLE_OPTIONS } from '../constants/notification.constants';
import type { UserOverviewDto } from '@/features/students';

interface NotificationEditorDrawerProps {
    open: boolean;
    editing: NotificationListItemDto | null;
    editorMode: EditorMode;
    isSaving: boolean;
    form: FormInstance<NotificationFormValues>;
    userOptions: Array<{ label: React.ReactNode; value: string; searchValue: string }>;
    isUsersLoading: boolean;
    onLoadUsers: () => void;
    usersFooter: React.ReactNode;
    selectedUsers: UserOverviewDto[];
    onSearchUsers: (term: string) => void;
    onUsersChange: (values: string[]) => void;
    onSubmit: () => void;
    onClose: () => void;
}

export const NotificationEditorDrawer: React.FC<NotificationEditorDrawerProps> = ({
    open,
    editing,
    editorMode,
    isSaving,
    form,
    userOptions,
    isUsersLoading, onLoadUsers, usersFooter,
    selectedUsers,
    onSearchUsers,
    onUsersChange,
    onSubmit,
    onClose,
}) => {
    const creating = editorMode === 'create';
    return (
        <AppDrawer open={open} onClose={onClose} destroyOnHidden width={600}
            styles={{ header: { background: '#edf5ff' } }}
            title={<NoticeHeading mode={editorMode} />}
            footer={<>
                <Button size="large" disabled={isSaving} onClick={onClose}>Hủy</Button>
                <Button size="large" type="primary" loading={isSaving} onClick={onSubmit}
                    icon={creating ? <SendOutlined /> : <CheckOutlined />}>
                    {creating ? 'Gửi thông báo' : 'Lưu thay đổi'}
                </Button>
            </>}>
            <Form layout="vertical" form={form} preserve={false} initialValues={DEFAULT_FORM}
                requiredMark={false} className="[&_label]:font-semibold">
                {creating ? <>
                    <Form.Item name="targetType" label="Gửi đến">
                        <Segmented block size="large" aria-label="Hình thức gửi" options={[
                            { label: 'Theo vai trò', value: 'role', icon: <TeamOutlined /> },
                            { label: 'Chọn người', value: 'users', icon: <UserOutlined /> },
                        ]} />
                    </Form.Item>
                    <Form.Item noStyle shouldUpdate={(prev, next) => prev.targetType !== next.targetType}>
                        {({ getFieldValue }) => getFieldValue('targetType') === 'users' ? <>
                            <Form.Item name="targetUserIds" label="Người nhận"
                                rules={[{ required: true, message: 'Vui lòng chọn ít nhất một người dùng.' }]}>
                                <Select mode="multiple" size="large" placeholder="Tìm theo tên hoặc email"
                                    filterOption={false} onSelect={() => onSearchUsers('')}
                                    onPopupScroll={event => {
                                        const el = event.currentTarget;
                                        if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) onLoadUsers();
                                    }}
                                    popupRender={menu => <div onMouseDown={e => e.preventDefault()}>{menu}{usersFooter}</div>}
                                    onSearch={onSearchUsers} onChange={onUsersChange} options={userOptions}
                                    maxTagCount={0} maxTagPlaceholder={values => values.length + ' người đã chọn'}
                                    loading={isUsersLoading} notFoundContent={isUsersLoading ? 'Đang tìm…' : 'Không tìm thấy người dùng'} />
                            </Form.Item>
                            {selectedUsers.length > 0 && <ul className="-mt-2 mb-5 max-h-44 divide-y divide-slate-200 overflow-auto">
                                {selectedUsers.map(user => <li key={user.id} className="flex items-center gap-3 py-2">
                                    <Avatar src={user.avatarUrl || undefined} style={{ flexShrink: 0 }}>
                                        {(user.displayName || user.email).charAt(0).toUpperCase()}
                                    </Avatar>
                                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                                        <strong>{user.displayName || 'Chưa đặt tên'}</strong>
                                        <div className="text-[13px] text-slate-600">{user.email}</div>
                                    </div>
                                    <Button type="text" danger aria-label={'Bỏ ' + user.email} icon={<DeleteOutlined />}
                                        onClick={() => onUsersChange(selectedUsers.filter(u => u.id !== user.id).map(u => u.id))} />
                                </li>)}
                            </ul>}
                        </> : <Form.Item label="Vai trò người nhận" name="targetRole"
                            rules={[{ required: true, message: 'Vui lòng chọn vai trò.' }]}>
                            <Select size="large" options={ROLE_OPTIONS} />
                        </Form.Item>}
                    </Form.Item>
                </> : editing && <NoticeRecipient item={editing} />}
                <div className="mt-5 pb-3 border-t border-slate-200 pt-5">
                    <Form.Item label="Tiêu đề" name="title" rules={[
                        { required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề.' },
                        { max: 255, message: 'Tối đa 255 ký tự.' },
                    ]}>
                        <Input size="large" maxLength={255} showCount placeholder="Ví dụ: Lịch thi thử IELTS" />
                    </Form.Item>
                    <Form.Item label="Nội dung (không bắt buộc)" name="message"
                        rules={[{ max: 2000, message: 'Tối đa 2000 ký tự.' }]}>
                        <Input.TextArea autoSize={{ minRows: 4, maxRows: 9 }} showCount maxLength={2000}
                            placeholder="Nhập thông tin chi tiết hoặc hướng dẫn cho người nhận…" />
                    </Form.Item>
                </div>
                <Form.Item noStyle shouldUpdate>
                    {({ getFieldValue }) => <NoticeMessage preview title={getFieldValue('title')} message={getFieldValue('message')} />}
                </Form.Item>
            </Form>
        </AppDrawer>
    );
};
