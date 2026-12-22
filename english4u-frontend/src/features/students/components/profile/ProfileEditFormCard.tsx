import { useEffect } from 'react';
import { Button, Col, Form, Input, Row, Select } from 'antd';
import { MailOutlined, PhoneOutlined, UserOutlined, CheckOutlined } from '@ant-design/icons';
import { PROFILE_GOAL_OPTIONS } from '../../constants/student.constants';
import type { UserProfileDto } from '../../types/user.types';

export interface ProfileFormValues {
    displayName: string;
    phone?: string;
    position?: string;
}

export interface ProfileEditFormCardProps {
    profile: UserProfileDto;
    isUpdating: boolean;
    onUpdate: (values: ProfileFormValues) => Promise<void>;
}

export const ProfileEditFormCard: React.FC<ProfileEditFormCardProps> = ({
    profile,
    isUpdating,
    onUpdate,
}) => {
    const [form] = Form.useForm<ProfileFormValues>();

    useEffect(() => {
        form.setFieldsValue({
            displayName: profile.displayName || '',
            phone: profile.phone || '',
            position: profile.position || '',
        });
    }, [profile.displayName, profile.phone, profile.position, form]);

    return (
        <section className="profile-panel">
            <h2>Thông tin cá nhân</h2>
            <Form form={form} layout="vertical" onFinish={onUpdate} size="large">
                <Row gutter={16}>
                    <Col xs={24} xl={12}>
                        <Form.Item
                            name="displayName"
                            label="Tên hiển thị"
                            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên hiển thị.' }]}
                        >
                            <Input prefix={<UserOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập tên hiển thị" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} xl={12}>
                        <Form.Item label="Email">
                            <Input disabled value={profile.email} prefix={<MailOutlined style={{ color: '#94a3b8' }} />} />
                        </Form.Item>
                    </Col>
                    <Col xs={24} xl={12}>
                        <Form.Item
                            name="phone"
                            label="Số điện thoại"
                            rules={[{ pattern: /^$|^[0-9+\-\s]{9,15}$/, message: 'Số điện thoại không hợp lệ.' }]}
                        >
                            <Input prefix={<PhoneOutlined style={{ color: '#94a3b8' }} />} placeholder="Nhập số điện thoại" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} xl={12}>
                        <Form.Item name="position" label="Mục tiêu hoặc vai trò">
                            <Select
                                allowClear
                                showSearch
                                placeholder="Chọn mục tiêu hoặc vai trò"
                                optionFilterProp="label"
                                options={PROFILE_GOAL_OPTIONS}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <div className="profile-actions">
                    <Button htmlType="button" onClick={() => form.setFieldsValue({
                        displayName: profile.displayName || '', phone: profile.phone || '', position: profile.position || '',
                    })}>Hoàn tác</Button>
                    <Button type="primary" htmlType="submit" icon={<CheckOutlined />} loading={isUpdating}>Lưu thay đổi</Button>
                </div>
            </Form>
        </section>
    );
};
