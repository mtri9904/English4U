import { Button, Modal, Tag } from 'antd';
import { AppDrawer } from '@/components/AppDrawer';
import type { ExamDto } from '../../types/exam.types';

interface Props {
    history?: ExamDto;
    publishing: boolean;
    onClose: () => void;
    onEdit: (id: string) => void;
    onView: (id: string) => void;
    onPublish: (id: string) => void;
}

export function ExamVersionDrawer({ history, publishing, onClose, onEdit, onView, onPublish }: Props) {
    const draft = history?.versions?.find(v => !v.isArchived && !v.isPublished);
    return (
        <AppDrawer title="Lịch sử phiên bản" open={!!history} onClose={onClose} width="min(480px, 100vw)">
            {history?.versions?.map(v => (
                <section key={v.id} className="border-b border-slate-200 py-5 first:pt-0">
                    <div className="flex items-center gap-3">
                        <strong>V{v.versionNumber}</strong>
                        <Tag color={v.isPublished ? 'green' : v.isArchived ? 'default' : 'gold'}>
                            {v.isPublished ? 'Công khai' : v.isArchived ? 'Đã lưu trữ' : 'Bản nháp'}
                        </Tag>
                    </div>
                    <h3 className="my-2 break-words text-base font-semibold">{v.title}</h3>
                    <p className="text-sm text-slate-600">
                        Tạo ngày {new Date(v.createdAt).toLocaleDateString('vi-VN')} · {v.attempts} lượt thi · {v.activeAttempts} đang làm
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button onClick={() => onView(v.id)}>Xem chi tiết</Button>
                        {(!draft || draft.id === v.id) && (
                            <Button onClick={() => onEdit(v.id)}>
                                {v.isArchived ? 'Khôi phục thành nháp' : v.isPublished ? 'Tạo bản nháp' : 'Chỉnh sửa'}
                            </Button>
                        )}
                        {draft?.id === v.id && (
                            <Button type="primary" loading={publishing}
                                onClick={() => Modal.confirm({
                                    title: `Xuất bản V${v.versionNumber}?`,
                                    content: 'Lượt thi mới sẽ dùng phiên bản này. Các lượt đang làm vẫn giữ nguyên đề.',
                                    okText: 'Xuất bản', cancelText: 'Hủy',
                                    onOk: () => onPublish(v.id),
                                })}>Xuất bản</Button>
                        )}
                    </div>
                </section>
            ))}
        </AppDrawer>
    );
}
