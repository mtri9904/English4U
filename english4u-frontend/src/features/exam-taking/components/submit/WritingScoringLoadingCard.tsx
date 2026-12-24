import type { WritingStatus } from '../../hooks/useWritingStatus';
import { Alert, Button, Card, Progress, Space, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';

interface WritingScoringLoadingCardProps {
    state?: WritingStatus['state'] | 'Sending';
    completed: number;
    totalTasks: number;
    onRetry: () => void;
}

export function WritingScoringLoadingCard({ state, completed, totalTasks, onRetry }: WritingScoringLoadingCardProps) {
    if (state === 'Failed' || state === 'Inactive' || state === 'Disconnected') {
        const disconnected = state === 'Disconnected';
        return (
            <Alert
                showIcon
                type="warning"
                message={disconnected ? 'Chưa kết nối được với dịch vụ chấm bài' : 'Chưa chấm xong bài Writing'}
                description={
                    <Space direction="vertical" size={12}>
                        <span>Bài viết đã lưu. {disconnected
                            ? 'Hãy kiểm tra lại trạng thái chấm bài.'
                            : 'Khi chấm lại, hệ thống sẽ giữ các Task đã chấm thành công.'}</span>
                        <Button icon={<ReloadOutlined />} onClick={onRetry}>
                            {disconnected ? 'Kết nối lại' : 'Chấm lại'}
                        </Button>
                    </Space>
                }
            />
        );
    }
    const title = state === 'Sending' ? 'Đang gửi bài Writing'
        : state === 'Pending' ? 'Bài đã vào hàng chờ'
        : state === 'Processing' ? 'Đang chấm bài Writing' : 'Đang kiểm tra kết quả';
    return (
        <Card role="status">
            <Typography.Title level={4} style={{ marginTop: 0 }}>{title}</Typography.Title>
            {state === 'Processing' && (
                <>
                    <Typography.Text>Đã chấm {completed}/{totalTasks} Task</Typography.Text>
                    <Progress percent={Math.round(100 * completed / Math.max(totalTasks, 1))} showInfo={false} />
                </>
            )}
            {state !== 'Sending' && <Typography.Text type="secondary">
                Bài viết đã lưu. Bạn có thể đóng trang và xem kết quả sau trong Bài thi của tôi.
            </Typography.Text>}
        </Card>
    );
}
