import {
    CalendarOutlined, CheckCircleFilled, CopyOutlined, EditOutlined, EyeOutlined,
    HistoryOutlined, InboxOutlined, RollbackOutlined, SendOutlined, TeamOutlined,
} from '@ant-design/icons';
import { Button, Empty, Modal, Tag } from 'antd';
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
    const versions = [...(history?.versions ?? [])].sort((a, b) => b.versionNumber - a.versionNumber);
    const draft = versions.find(v => !v.isArchived && !v.isPublished);
    const active = versions.reduce((sum, v) => sum + v.activeAttempts, 0);

    return (
        <AppDrawer
            title={<span className="flex items-center gap-2"><HistoryOutlined /> Lịch sử phiên bản</span>}
            styles={{ header: { background: '#edf5ff' } }}
            open={!!history}
            onClose={onClose}
            viewKey={history?.id}
        >
            <header className="mb-6 border-b border-slate-200 pb-5">
                <h2 className="text-xl font-bold leading-snug text-[#102853] [overflow-wrap:anywhere]">{history?.title}</h2>
                <p className="mt-2 text-slate-600">{versions.length} phiên bản · {active} lượt đang làm</p>
                {active > 0 && (
                    <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-blue-900">
                        Khi xuất bản đề mới, học viên đang làm bài vẫn tiếp tục với phiên bản đã bắt đầu.
                    </p>
                )}
            </header>
            {!versions.length && <Empty description="Chưa có lịch sử phiên bản" />}
            <ol className="m-0 list-none p-0">
                {versions.map(v => {
                    const Icon = v.isPublished ? CheckCircleFilled : v.isArchived ? InboxOutlined : EditOutlined;
                    const tone = v.isPublished ? 'bg-emerald-50 text-emerald-700' : v.isArchived
                        ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-800';
                    return (
                        <li key={v.id} className="relative flex gap-3 pb-8 last:pb-0 before:absolute before:inset-y-0 before:left-4 before:w-px before:bg-slate-200 last:before:hidden">
                            <span className={`relative grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-white ${tone}`}>
                                <Icon className="text-base!" />
                            </span>
                            <div className="@container min-w-0 flex-1">
                                <div className="flex min-h-8 flex-wrap items-center gap-2">
                                    <strong className="text-base text-[#102853]">V{v.versionNumber}</strong>
                                    <Tag bordered={false} color={v.isPublished ? 'green' : v.isArchived ? 'default' : 'gold'}>
                                        {v.isPublished ? 'Công khai' : v.isArchived ? 'Đã lưu trữ' : 'Bản nháp'}
                                    </Tag>
                                    <span className="flex items-center gap-1.5 text-xs text-slate-600 @[330px]:ml-auto">
                                        <CalendarOutlined /> {new Date(v.createdAt).toLocaleDateString('vi-VN')}
                                    </span>
                                </div>
                                {v.title !== history?.title && <h3 className="mt-2 font-semibold [overflow-wrap:anywhere]">{v.title}</h3>}
                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                                    <span><TeamOutlined /> {v.attempts} lượt thi</span>
                                    <span className={v.activeAttempts ? 'font-semibold text-blue-700' : ''}>{v.activeAttempts} đang làm</span>
                                </div>
                                <div className="mt-4 flex flex-col gap-2 @[360px]:flex-row @[360px]:flex-wrap">
                                    <Button icon={<EyeOutlined />} onClick={() => onView(v.id)}>Xem chi tiết</Button>
                                    {(!draft || draft.id === v.id) && (
                                        <Button type={v.isPublished ? 'primary' : 'default'}
                                            icon={v.isArchived ? <RollbackOutlined /> : v.isPublished ? <CopyOutlined /> : <EditOutlined />}
                                            onClick={() => onEdit(v.id)}>
                                            {v.isArchived ? 'Khôi phục thành nháp' : v.isPublished ? 'Tạo bản nháp' : 'Chỉnh sửa'}
                                        </Button>
                                    )}
                                        {draft?.id === v.id && (
                                            <Button type="primary" icon={<SendOutlined />} loading={publishing}
                                                onClick={() => Modal.confirm({
                                                    title: `Xuất bản V${v.versionNumber}?`,
                                                    content: 'Lượt thi mới sẽ dùng phiên bản này. Các lượt đang làm vẫn giữ nguyên đề.',
                                                    okText: 'Xuất bản', cancelText: 'Hủy',
                                                    onOk: () => onPublish(v.id),
                                                })}>Xuất bản</Button>
                                        )}
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ol>
        </AppDrawer>
    );
}
