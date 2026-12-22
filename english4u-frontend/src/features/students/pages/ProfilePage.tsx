import React, { useEffect } from 'react';
import { Avatar, Button, Form, Input, message, Badge, Upload, Modal, Collapse } from 'antd';
import { PageLoadingState, PageErrorState } from '@/components';
import {
    UserOutlined,
    CheckOutlined,
    MailOutlined,
    CameraOutlined,
    CalendarOutlined,
    HistoryOutlined,
    PhoneOutlined,
    BankOutlined,
    IdcardOutlined
} from '@ant-design/icons';
import { ProfilePasswordCard } from '../components/profile';
import { useUserProfileQuery, useUpdateProfileMutation, useChangePasswordMutation, useDeleteSelfAccountMutation } from '../hooks/useStudentQueries';
import { uploadToCloudinary } from '@/shared/lib/cloudinary';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';


const { confirm } = Modal;

export const ProfilePage: React.FC = () => {
    const { data: profile, isLoading, isError, refetch } = useUserProfileQuery();
    const updateProfileMutation = useUpdateProfileMutation();
    const changePasswordMutation = useChangePasswordMutation();
    const deleteSelfMutation = useDeleteSelfAccountMutation();
    const [form] = Form.useForm();


    const savedFields = React.useMemo(() => ({
        displayName: profile?.displayName,
        email: profile?.email,
        phone: profile?.phone,
        department: profile?.department,
        position: profile?.position,
        notes: profile?.notes,
    }), [profile]);
    const fields = Form.useWatch([], form);
    const changed = fields && Object.entries(savedFields).some(([name, value]) =>
        (fields[name] ?? '') !== (value ?? ''));

    useEffect(() => {
        if (profile) form.setFieldsValue(savedFields);
    }, [profile, savedFields, form]);

    const handleUpdateProfile = async (values: any) => {
        try {
            await updateProfileMutation.mutateAsync({
                displayName: values.displayName,
                avatarUrl: profile?.avatarUrl || undefined,
                phone: values.phone,
                department: values.department,
                position: values.position,
                notes: values.notes
            });
            message.success('Cập nhật thông tin tài khoản thành công!');
        } catch (error: any) {
            message.error(error.response?.data?.message || 'Không thể cập nhật hồ sơ');
        }
    };

    const handleAvatarUpload = async (file: File) => {
        const hide = message.loading('Đang tải ảnh lên...', 0);
        try {
            const url = await uploadToCloudinary(file, 'image');
            await updateProfileMutation.mutateAsync({
                displayName: profile?.displayName || '',
                phone: profile?.phone || undefined,
                department: profile?.department || undefined,
                position: profile?.position || undefined,
                notes: profile?.notes || undefined,
                avatarUrl: url
            });
            message.success('Cập nhật ảnh đại diện thành công!');
        } catch (error: any) {
            message.error('Lỗi khi tải ảnh lên: ' + (error.message || 'Unknown error'));
        } finally {
            hide();
        }
        return false;
    };

    const handleChangePassword = async (values: any) => {
        try {
            await changePasswordMutation.mutateAsync({
                oldPassword: values.oldPassword,
                newPassword: values.newPassword
            });
            message.success('Đổi mật khẩu thành công!');
            return true;
        } catch (error: any) {
            message.error(error.response?.data?.message || 'Mật khẩu cũ không chính xác');
            return false;
        }
    };

    if (isLoading) {
        return <PageLoadingState type="spin" tip="Đang tải dữ liệu tài khoản..." />;
    }

    if (isError || !profile) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(75vh)', width: '100%' }}>
                <PageErrorState
                    title="Không thể tải thông tin tài khoản"
                    subTitle="Đã có lỗi xảy ra khi tải dữ liệu hồ sơ quản trị viên."
                    onRetry={() => refetch()}
                />
            </div>
        );
    }

    const confirmDelete = () => {
        confirm({
            title: 'Xác nhận xóa tài khoản?',
            content: 'Hành động này sẽ xóa toàn bộ dữ liệu của bạn. Bạn có chắc chắn muốn tiếp tục?',
            okText: 'Xóa vĩnh viễn',
            okType: 'danger',
            cancelText: 'Hủy',
            onOk: async () => {
                try {
                    await deleteSelfMutation.mutateAsync();
                    message.success('Tài khoản của bạn đã được xóa.');
                    localStorage.removeItem('token');
                    localStorage.removeItem('userId');
                    window.location.href = '/login';
                } catch (error) {
                    message.error('Có lỗi xảy ra khi xóa tài khoản.');
                }
            }
        });

    };

    return (
        <div className="admin-profile">
            <aside>
                <section className="admin-identity">
                    <div className="admin-photo">
                        <Upload accept="image/*" showUploadList={false} beforeUpload={handleAvatarUpload}>
                            <button type="button" aria-label="Đổi ảnh đại diện">
                                <Avatar size={96} src={profile.avatarUrl} style={{ background: '#1756c9' }}>
                                    {profile.displayName?.charAt(0).toUpperCase() || 'A'}
                                </Avatar>
                                <CameraOutlined />
                            </button>
                        </Upload>
                    </div>
                    <h1>{profile.displayName || 'Quản trị viên'}</h1>
                    <p>{profile.email}</p>
                    <div className="admin-role">
                        <span>{profile.role === 'Admin' ? 'Quản trị viên' : profile.role}</span>
                        <Badge status={profile.isActive ? 'success' : 'error'} text={profile.isActive ? 'Hoạt động' : 'Đã khóa'} />
                    </div>
                    <dl>
                        <dt><CalendarOutlined /> Ngày tham gia</dt>
                        <dd>{formatDateTimeToMinute(profile.createdAt) || '—'}</dd>
                        <dt><HistoryOutlined /> Đăng nhập gần nhất</dt>
                        <dd>{formatDateTimeToMinute(profile.lastLoginAt) || '—'}</dd>
                    </dl>
                </section>
                <ProfilePasswordCard isChanging={changePasswordMutation.isPending} onChangePassword={handleChangePassword} />
            </aside>
            <div>
                <section className="admin-editor">
                    <h2>Thông tin cá nhân</h2>
                    <Form form={form} layout="vertical" onFinish={handleUpdateProfile} size="large" scrollToFirstError>
                        <div className="admin-fields">
                            <Form.Item name="displayName" label="Tên hiển thị" rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên hiển thị.' }]}>
                                <Input placeholder="Tên hiển thị" prefix={<UserOutlined />} />
                            </Form.Item>
                            <Form.Item name="phone" label="Số điện thoại" rules={[{ pattern: /^[0-9+\-]{9,15}$/, message: 'Số điện thoại không hợp lệ' }]}>
                                <Input type="tel" placeholder="Nhập số điện thoại" prefix={<PhoneOutlined />} />
                            </Form.Item>
                        </div>
                        <Form.Item name="email" label="Email đăng nhập">
                            <Input disabled prefix={<MailOutlined />} />
                        </Form.Item>
                        <h2>Thông tin công việc</h2>
                        <div className="admin-fields">
                            <Form.Item name="department" label="Phòng ban">
                                <Input placeholder="Ví dụ: Đào tạo" prefix={<BankOutlined />} />
                            </Form.Item>
                            <Form.Item name="position" label="Chức vụ">
                                <Input placeholder="Ví dụ: Quản trị viên" prefix={<IdcardOutlined />} />
                            </Form.Item>
                        </div>
                        <Form.Item name="notes" label="Ghi chú nội bộ">
                            <Input.TextArea rows={3} placeholder="Nhập ghi chú bổ sung" />
                        </Form.Item>
                        <div className="admin-save">
                            <small role="status">{changed ? 'Có thay đổi chưa lưu' : ''}</small>
                            {changed && <Button disabled={updateProfileMutation.isPending}
                                onClick={() => form.setFieldsValue(savedFields)}>Hoàn tác</Button>}
                            <Button type="primary" htmlType="submit" disabled={!changed} icon={<CheckOutlined />}
                                loading={updateProfileMutation.isPending}>Lưu thay đổi</Button>
                        </div>
                    </Form>
                </section>
                <Collapse className="admin-delete" expandIconPosition="end" items={[{
                    key: 'delete', label: 'Xóa tài khoản vĩnh viễn',
                    children: <>
                        <p>Thông tin cá nhân, lịch sử học tập và kết quả thi sẽ bị xóa vĩnh viễn. Bạn không thể hoàn tác thao tác này.</p>
                        <Button danger onClick={confirmDelete}>Xóa tài khoản của tôi</Button>
                    </>,
                }]} />
            </div>
        </div>
    );
};
