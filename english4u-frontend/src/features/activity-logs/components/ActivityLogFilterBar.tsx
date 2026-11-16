import React from 'react';
import { Card, Input, Select, DatePicker, Button, Space, Row, Col } from 'antd';
import {
    SearchOutlined,
    ReloadOutlined,
    ClearOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';

interface ActivityLogFilterBarProps {
    search: string;
    onSearchChange: (val: string) => void;
    subsystem?: string;
    onSubsystemChange: (val?: string) => void;
    action?: string;
    onActionChange: (val?: string) => void;
    dateRange: [Dayjs | null, Dayjs | null] | null;
    onDateRangeChange: (dates: [Dayjs | null, Dayjs | null] | null) => void;
    onReset: () => void;
    onRefresh: () => void;
    isRefreshing?: boolean;
}

export const ActivityLogFilterBar: React.FC<ActivityLogFilterBarProps> = ({
    search,
    onSearchChange,
    subsystem,
    onSubsystemChange,
    action,
    onActionChange,
    dateRange,
    onDateRangeChange,
    onReset,
    onRefresh,
    isRefreshing = false,
}) => {
    return (
        <Card
            bordered={false}
            style={{
                borderRadius: 12,
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                border: '1px solid #e2e8f0',
                marginBottom: 16,
            }}
            styles={{ body: { padding: '16px' } }}
        >
            <Row gutter={[12, 12]} align="middle">
                <Col xs={24} md={6} lg={6}>
                    <Input
                        allowClear
                        placeholder="Tìm kiếm mô tả, người dùng, đối tượng..."
                        prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        style={{ borderRadius: 8 }}
                    />
                </Col>

                <Col xs={24} sm={12} md={4} lg={4}>
                    <Select
                        allowClear
                        placeholder="Tất cả phân hệ"
                        value={subsystem || undefined}
                        onChange={onSubsystemChange}
                        style={{ width: '100%' }}
                        options={[
                            { label: 'Tất cả phân hệ', value: 'ALL' },
                            { label: 'Đề thi (Exams)', value: 'Đề thi' },
                            { label: 'Bài làm thi (Attempts)', value: 'Bài làm thi' },
                            { label: 'Người dùng & Học viên', value: 'Người dùng' },
                            { label: 'Thông báo hệ thống', value: 'Thông báo' },
                            { label: 'Phản hồi & Báo lỗi', value: 'Phản hồi' },
                            { label: 'Flashcard từ vựng', value: 'Flashcard' },
                            { label: 'Chép chính tả', value: 'Chép chính tả' },
                            { label: 'Cấu hình AI & Quota', value: 'Cấu hình AI' },
                            { label: 'Tin tức The Guardian', value: 'Tin tức' },
                            { label: 'Tác vụ Hệ thống', value: 'Hệ thống' },
                        ]}
                    />
                </Col>

                <Col xs={24} sm={12} md={4} lg={4}>
                    <Select
                        allowClear
                        placeholder="Tất cả hành động"
                        value={action || undefined}
                        onChange={onActionChange}
                        style={{ width: '100%' }}
                        options={[
                            { label: 'Tất cả hành động', value: 'ALL' },
                            { label: 'Tạo mới', value: 'Tạo mới' },
                            { label: 'Cập nhật', value: 'Cập nhật' },
                            { label: 'Xóa', value: 'Xóa' },
                            { label: 'Xuất bản', value: 'Xuất bản' },
                            { label: 'Hạ xuất bản', value: 'Hạ xuất bản' },
                            { label: 'Bắt đầu làm bài', value: 'Bắt đầu làm bài' },
                            { label: 'Nộp bài', value: 'Nộp bài' },
                            { label: 'Gửi phản hồi', value: 'Gửi phản hồi' },
                            { label: 'AI Chấm bài', value: 'AI Chấm bài' },
                            { label: 'Phát sóng', value: 'Phát sóng' },
                            { label: 'Đồng bộ', value: 'Đồng bộ' },
                            { label: 'Đăng nhập', value: 'Đăng nhập' },
                            { label: 'Đăng ký', value: 'Đăng ký' },
                        ]}
                    />
                </Col>

                <Col xs={24} md={6} lg={6}>
                    <DatePicker.RangePicker
                        value={dateRange}
                        onChange={(dates) => {
                            if (!dates) {
                                onDateRangeChange(null);
                            } else {
                                onDateRangeChange([dates[0], dates[1]]);
                            }
                        }}
                        format="DD/MM/YYYY"
                        placeholder={['Từ ngày', 'Đến ngày']}
                        style={{ width: '100%', borderRadius: 8 }}
                        maxDate={dayjs()}
                    />
                </Col>

                <Col xs={24} md={4} lg={4}>
                    <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                        <Button
                            icon={<ClearOutlined />}
                            onClick={onReset}
                            style={{ borderRadius: 8 }}
                            title="Xóa bộ lọc"
                        >
                            Đặt lại
                        </Button>
                        <Button
                            type="primary"
                            icon={<ReloadOutlined spin={isRefreshing} />}
                            onClick={onRefresh}
                            style={{
                                borderRadius: 8,
                                background: '#2563eb',
                            }}
                            title="Tải lại danh sách"
                        >
                            Làm mới
                        </Button>
                    </Space>
                </Col>
            </Row>
        </Card>
    );
};
