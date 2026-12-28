import React, { useEffect, useState } from 'react';
import { FeedbackBrowserInfo } from '../FeedbackBrowserInfo';
import { AppDrawer } from '@/components/AppDrawer';
import { Button, Form, Input, Image, Popconfirm, Select, Timeline, Typography, message } from 'antd';
import { CheckOutlined, DeleteOutlined, UndoOutlined } from '@ant-design/icons';
import { FeedbackCategory, FeedbackState } from '../FeedbackMeta';
import type { FeedbackStatus } from '../../types/feedback.types';
import {
    FEEDBACK_PRIORITIES,
    formatMediaUrl,
} from '../../constants/feedback.constants';
import {
    useFeedbackDetailQuery,
    useUpdateFeedbackStatusMutation,
    useDeleteFeedbackMutation,
} from '../../hooks/useFeedbackQueries';

interface AdminFeedbackDrawerProps {
    feedbackId: string | null;
    open: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

export const AdminFeedbackDrawer: React.FC<AdminFeedbackDrawerProps> = ({
    feedbackId,
    open,
    onClose,
    onSuccess,
}) => {
    const [actionForm] = Form.useForm();
    const {
        data: detail,
        isLoading,
        isError,
        refetch,
    } = useFeedbackDetailQuery(feedbackId || undefined, {
        enabled: open && !!feedbackId,
    });

    const updateStatusMutation = useUpdateFeedbackStatusMutation();
    const deleteMutation = useDeleteFeedbackMutation();

    const closed = detail?.status === 'RESOLVED' || detail?.status === 'REJECTED';
    const [reopening, setReopening] = useState(false);
    const rejecting = Form.useWatch('status', actionForm) === 'REJECTED' && !closed;

    useEffect(() => {
        setReopening(false);
        if (detail?.status) {
            actionForm.setFieldsValue({
                status: detail.status === 'RECEIVED' ? 'IN_PROGRESS' : undefined,
                note: '',
            });
        }
    }, [feedbackId, open, detail?.status, actionForm]);

    const handleUpdateStatus = async (values: { status: FeedbackStatus; note?: string }) => {
        if (!feedbackId || !detail || updateStatusMutation.isPending || (closed && !reopening)) return;
        try {
            await updateStatusMutation.mutateAsync({
                id: feedbackId,
                payload: {
                    status: closed ? 'IN_PROGRESS' : values.status,
                    reopen: closed,
                    note: values.note?.trim() || undefined,
                },
            });
            message.success('Cập nhật tiến độ xử lý thành công!');
            actionForm.setFieldValue('note', '');
            setReopening(false);
            onSuccess?.();
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Cập nhật thất bại. Vui lòng thử lại!';
            message.error(msg);
            void refetch();
        }
    };

    const handleDeleteFeedback = async () => {
        if (!feedbackId) return;
        try {
            await deleteMutation.mutateAsync(feedbackId);
            message.success('Đã xóa phản hồi và dọn dẹp các tệp đính kèm trên Cloudinary thành công!');
            onSuccess?.();
            onClose();
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Không thể xóa phản hồi. Vui lòng thử lại!';
            message.error(msg);
        }
    };

    return (
        <AppDrawer open={open} onClose={onClose} width={660} title="Xử lý phản hồi" viewKey={feedbackId ?? undefined}
            footer={detail && <>
                <Popconfirm title="Xóa phản hồi này?" description="Phản hồi và tệp đính kèm sẽ bị xóa vĩnh viễn."
                    okText="Xóa" cancelText="Hủy" okButtonProps={{ danger: true, loading: deleteMutation.isPending }}
                    onConfirm={handleDeleteFeedback}>
                    <Button danger icon={<DeleteOutlined />} loading={deleteMutation.isPending}>Xóa</Button>
                </Popconfirm>
                {closed && !reopening ? (
                    <Button key="reopen" htmlType="button" type="primary" icon={<UndoOutlined />} onClick={() => setReopening(true)}>
                        Mở lại phản hồi
                    </Button>
                ) : <Button key="submit" type="primary" icon={<CheckOutlined />} form="feedback-resolution" htmlType="submit"
                    loading={updateStatusMutation.isPending}>
                    {closed ? 'Xác nhận mở lại' : 'Lưu cập nhật'}
                </Button>}
            </>}>
            {isLoading ? 'Đang tải phản hồi…' : isError || !detail ? (
                <Button onClick={() => void refetch()}>Không tải được phản hồi. Thử lại</Button>
            ) : (
                <div className="interaction-detail">
                    <div>
                        <div className="interaction-meta">
                            <FeedbackCategory type={detail.type} /><FeedbackState status={detail.status} />
                            <span>Ưu tiên {FEEDBACK_PRIORITIES[detail.priority]?.label}</span>
                        </div>
                        <h2>{detail.title}</h2>
                        <Typography.Text copyable>{detail.code}</Typography.Text> · {detail.createdAt}
                        <p>{detail.senderName} ({detail.senderRole}) · {detail.senderEmail}</p>
                        <small>Cập nhật {detail.updatedAt}</small>
                    </div>
                    <div><h3>Mô tả</h3><p>{detail.description}</p></div>
                    {detail.suggestedSolution && <div><h3>Đề xuất</h3><p>{detail.suggestedSolution}</p></div>}
                    {!!detail.attachments?.length && <div>
                        <h3>Ảnh đính kèm ({detail.attachments.length})</h3>
                        <div className="interaction-meta">
                            <Image.PreviewGroup>
                                {detail.attachments.map((url, i) => <Image key={url} width={100} height={84}
                                    style={{ objectFit: 'cover', borderRadius: 10 }} src={formatMediaUrl(url)} alt={'Ảnh đính kèm ' + (i + 1)} />)}
                            </Image.PreviewGroup>
                        </div>
                    </div>}
                    {detail.browserInfo && <FeedbackBrowserInfo userAgent={detail.browserInfo} />}
                    {(!closed || reopening) && <Form scrollToFirstError={{ focus: true }} id="feedback-resolution" form={actionForm} layout="vertical" onFinish={handleUpdateStatus}>
                        {closed ? (
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <strong>Chuyển về Đang xử lý</strong>
                                <Button disabled={updateStatusMutation.isPending} onClick={() => {
                                    actionForm.resetFields();
                                    setReopening(false);
                                }}>Hủy</Button>
                            </div>
                        ) : <Form.Item name="status" label="Trạng thái mới" rules={[{ required: true, message: 'Vui lòng chọn trạng thái.' }]}>
                            <Select options={[
                                ...(detail.status === 'RECEIVED' ? [{ label: 'Đang xử lý', value: 'IN_PROGRESS' }] : []),
                                { label: 'Đã xử lý', value: 'RESOLVED' },
                                { label: 'Từ chối', value: 'REJECTED' },
                            ]} />
                        </Form.Item>}
                        <Form.Item name="note" style={{ marginBottom: 0 }}
                            label={closed ? 'Lý do mở lại' : rejecting ? 'Lý do từ chối' : 'Ghi chú phản hồi cho học viên'}
                            rules={closed || rejecting ? [{ required: true, whitespace: true, message: 'Vui lòng nhập lý do.' }] : []}>
                            <Input.TextArea autoFocus={closed} rows={3} placeholder={closed || rejecting
                                ? 'Giải thích lý do để học viên biết'
                                : 'Mô tả cách xử lý hoặc hướng dẫn bước tiếp theo'} />
                        </Form.Item>
                    </Form>}
                    {!!detail.activityLogs?.length && <div>
                        <h3>Lịch sử xử lý</h3>
                        <Timeline style={{ marginTop: 20 }} items={detail.activityLogs.map(log => ({
                            color: log.isCurrent ? 'blue' : 'gray',
                            children: <div>
                                <FeedbackState status={log.status} /> {log.isCurrent && 'Hiện tại'}
                                <p>{log.note}</p>
                                <small>{log.actorName} · {log.createdAt}</small>
                            </div>,
                        }))} />
                    </div>}
                </div>
            )}
        </AppDrawer>
    );
};
