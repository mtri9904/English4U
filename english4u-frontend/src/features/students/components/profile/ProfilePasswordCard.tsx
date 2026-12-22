import { useState } from 'react';
import { Button, Col, Form, Input, Row } from 'antd';
import { LockOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { AppDrawer } from '@/components/AppDrawer';

export interface PasswordFormValues {
    oldPassword: string;
    newPassword: string;
    confirmPassword?: string;
}

export interface ProfilePasswordCardProps {
    isChanging: boolean;
    onChangePassword: (values: { oldPassword: string; newPassword: string }) => Promise<boolean>;
}

export const ProfilePasswordCard: React.FC<ProfilePasswordCardProps> = ({
    isChanging,
    onChangePassword,
}) => {
    const [form] = Form.useForm<PasswordFormValues>();

    const [open, setOpen] = useState(false);
    const handleSubmit = async ({ oldPassword, newPassword }: PasswordFormValues) => {
        if (await onChangePassword({ oldPassword, newPassword })) setOpen(false);
    };

    return (
        <section className="profile-panel profile-actions">
            <h2><SafetyCertificateOutlined /> Bảo mật</h2>
            <Button icon={<LockOutlined />} onClick={() => setOpen(true)}>Đổi mật khẩu</Button>
            <AppDrawer title="Đổi mật khẩu" open={open} onClose={() => setOpen(false)} destroyOnHidden
                footer={<>
                    <Button onClick={() => setOpen(false)}>Hủy</Button>
                    <Button type="primary" form="profile-password" htmlType="submit" loading={isChanging}>Đổi mật khẩu</Button>
                </>}>
                <Form id="profile-password" preserve={false} size="large" form={form} layout="vertical" onFinish={handleSubmit}>
                    <Form.Item
                        name="oldPassword"
                        label="Mật khẩu hiện tại"
                        rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại.' }]}
                    >
                        <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} />
                    </Form.Item>

                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="newPassword"
                                label="Mật khẩu mới"
                                rules={[{ required: true, message: 'Vui lòng nhập mật khẩu mới.' }]}
                            >
                                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="confirmPassword"
                                label="Xác nhận mật khẩu"
                                dependencies={['newPassword']}
                                rules={[
                                    { required: true, message: 'Vui lòng xác nhận mật khẩu mới.' },
                                    ({ getFieldValue }) => ({
                                        validator(_, value) {
                                            if (!value || getFieldValue('newPassword') === value) {
                                                return Promise.resolve();
                                            }
                                            return Promise.reject(new Error('Mật khẩu xác nhận không khớp.'));
                                        },
                                    }),
                                ]}
                            >
                                <Input.Password prefix={<LockOutlined style={{ color: '#94a3b8' }} />} />
                            </Form.Item>
                        </Col>
                    </Row>

                </Form>
            </AppDrawer>
        </section>
    );
};
