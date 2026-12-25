import { FeedbackBrowserInfo } from './FeedbackBrowserInfo';
import { AppDrawer } from '@/components/AppDrawer';
import React from 'react';
import { Button, Flex, Image, Spin, Timeline, Typography } from 'antd';
import { useFeedbackDetailQuery } from '../hooks/useFeedbackQueries';
import { FEEDBACK_PRIORITIES, FEEDBACK_STATUSES, formatMediaUrl } from '../constants/feedback.constants';

import { FeedbackCategory, FeedbackState } from './FeedbackMeta';
import { ArrowLeftOutlined, UserOutlined, CustomerServiceOutlined } from '@ant-design/icons';

interface FeedbackDetailDrawerProps {
    feedbackId?: string | null;
    open: boolean;
    onClose: () => void;
}

export const FeedbackDetailDrawer: React.FC<FeedbackDetailDrawerProps> = ({
    feedbackId,
    open,
    onClose,
}) => {
    const { data: detail, isLoading } = useFeedbackDetailQuery(feedbackId || undefined, {
        enabled: open && !!feedbackId,
    });

    return (
        <AppDrawer open={open} onClose={onClose} title="Chi tiết phản hồi" placement="left" viewKey={feedbackId ?? undefined}
            className="learner-feedback" footer={<Button icon={<ArrowLeftOutlined />} onClick={onClose}>Quay lại danh sách</Button>}>
            {isLoading ? <Flex vertical align="center" justify="center" gap="middle" className="min-h-48 text-slate-600"><Spin />Đang tải chi tiết…</Flex>
                : !detail ? <Flex vertical align="center" justify="center" gap="middle" className="min-h-48 text-slate-600">Không thể tải chi tiết phản hồi.</Flex>
                : (
                    <Flex component="article" vertical gap={24} className="fb-detail">
                        <section className="fb-summary">
                            <div className="fb-meta">
                                <FeedbackCategory type={detail.type} />
                                <FeedbackState status={detail.status} />
                            </div>
                            <h3>{detail.title}</h3>
                            <Flex wrap align="center" gap={10}>
                                <Typography.Text copyable={{ text: detail.code }}>{detail.code}</Typography.Text>
                                <span>{detail.createdAt}</span>
                            </Flex>
                            <p>Mức độ ưu tiên · <strong>{FEEDBACK_PRIORITIES[detail.priority]?.label}</strong></p>
                        </section>
                        <Flex vertical gap={12}>
                            <Flex align="center" gap={12}>
                                <UserOutlined />
                                <div><small>Người gửi · {detail.senderRole}</small><strong>{detail.senderName}</strong>
                                    {detail.senderEmail && <small>{detail.senderEmail}</small>}
                                </div>
                            </Flex>
                            <Flex align="center" gap={12}>
                                <CustomerServiceOutlined />
                                <div><small>Phụ trách</small><strong>{detail.assignedAdminName || 'Ban quản trị English4U'}</strong></div>
                            </Flex>
                        </Flex>
                        <div><h4>Mô tả chi tiết</h4><p>{detail.description}</p></div>
                        {detail.suggestedSolution && <div><h4>Đề xuất giải pháp</h4><p>{detail.suggestedSolution}</p></div>}
                        {!!detail.attachments?.length && (
                            <div>
                                <h4>Ảnh đính kèm</h4>
                                <div className="fb-images">
                                    <Image.PreviewGroup>
                                        {detail.attachments.map((url, index) => (
                                            <Image width="100%" key={index} src={formatMediaUrl(url)} alt={`Ảnh đính kèm ${index + 1}`} />
                                        ))}
                                    </Image.PreviewGroup>
                                </div>
                            </div>
                        )}
                        {detail.browserInfo && <FeedbackBrowserInfo userAgent={detail.browserInfo} />}
                        <div>
                            <h4>Lịch sử xử lý ({detail.activityLogs?.length ?? 0})</h4>
                            {detail.activityLogs?.length ? (
                                <Timeline className="fb-timeline" items={detail.activityLogs.map(log => ({
                                    color: FEEDBACK_STATUSES[log.status]?.dotColor,
                                    children: <>
                                        <strong>{FEEDBACK_STATUSES[log.status]?.label}</strong>
                                        {log.isCurrent && <span className="ml-2 text-xs text-blue-700">Hiện tại</span>}
                                        <small>{log.actorName} · {log.createdAt}</small>
                                        {log.note && <p>{log.note}</p>}
                                    </>,
                                }))} />
                            ) : <p>Chưa có cập nhật.</p>}
                        </div>
                    </Flex>
                )}
        </AppDrawer>
    );
};
