import { AppDrawer } from '@/components/AppDrawer';
import React, { useState, useRef } from 'react';
import { Button, Flex, Input, Spin, message } from 'antd';
import {
    BugOutlined, BulbOutlined, QuestionCircleOutlined, MoreOutlined,
    PictureOutlined, CloseOutlined, RightOutlined, SendOutlined, CheckCircleFilled,
} from '@ant-design/icons';
import { FeedbackCategory, FeedbackState } from './FeedbackMeta';
import './feedback.css';
import { useLocation } from 'react-router-dom';
import type { FeedbackType, FeedbackPriority, FeedbackListItem } from '../types/feedback.types';
import {
    FEEDBACK_TYPES,
    FEEDBACK_PRIORITIES,
} from '../constants/feedback.constants';
import {
    useCreateFeedbackMutation,
    useFeedbackListQuery,
    useUploadFeedbackImageMutation,
} from '../hooks/useFeedbackQueries';
import { FeedbackDetailDrawer } from './FeedbackDetailDrawer';

const categories = {
    BUG: { icon: BugOutlined, label: 'Báo lỗi', example: 'Bài nghe không có tiếng' },
    IMPROVEMENT: { icon: BulbOutlined, label: 'Cải tiến', example: 'Thêm chế độ ôn từ khó' },
    QUESTION: { icon: QuestionCircleOutlined, label: 'Câu hỏi', example: 'Làm sao để xem bài đã chấm?' },
    OTHER: { icon: MoreOutlined, label: 'Khác', example: 'Góp ý về nội dung bài học' },
};

interface FeedbackDrawerProps {
    open: boolean;
    onClose: () => void;
    initialTab?: 'create' | 'recent' | 'my';
}

export const FeedbackDrawer: React.FC<FeedbackDrawerProps> = ({
    open,
    onClose,
    initialTab = 'create',
}) => {
    const location = useLocation();
    const [activeTab, setActiveTab] = useState<'create' | 'recent' | 'my'>(initialTab);

    // Form fields
    const [type, setType] = useState<FeedbackType>('BUG');
    const [priority, setPriority] = useState<FeedbackPriority>('MEDIUM');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [suggestedSolution, setSuggestedSolution] = useState('');
    const [solutionOpen, setSolutionOpen] = useState(false);
    const [touched, setTouched] = useState({ title: false, description: false });
    const invalidTitle = touched.title && !title.trim();
    const invalidDescription = touched.description && !description.trim();
    const [uploadedImages, setUploadedImages] = useState<Array<{ previewUrl: string; serverUrl: string }>>([]);
    const [isUploading, setIsUploading] = useState(false);

    // Detail modal state
    const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Queries & mutations
    const createMutation = useCreateFeedbackMutation();
    const uploadImageMutation = useUploadFeedbackImageMutation();
    const list = useFeedbackListQuery(activeTab === 'my' ? 'my' : 'recent', open && activeTab !== 'create');
    const items = React.useMemo(() => {
        const rows = list.data?.pages.flatMap(page => page.items) ?? [];
        return [...new Map(rows.map(row => [row.id, row])).values()];
    }, [list.data]);
    const nextPage = React.useRef<HTMLButtonElement>(null);
    const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = list;
    React.useEffect(() => {
        const button = nextPage.current;
        if (!open || !button || !hasNextPage || isFetching || isFetchNextPageError ||
            typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false });
        });
        observer.observe(button);
        return () => observer.disconnect();
    }, [open, activeTab, hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);

    const busy = isUploading || createMutation.isPending;
    const formId = React.useId();

    const resetForm = () => {
        setSolutionOpen(false);
        setTouched({ title: false, description: false });
        setType('BUG');
        setPriority('MEDIUM');
        setTitle('');
        setDescription('');
        setSuggestedSolution('');
        uploadedImages.forEach((img) => {
            if (img.previewUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(img.previewUrl);
            }
        });
        setUploadedImages([]);
    };

    const handleFileSelect = async (files: FileList | File[]) => {
        if (busy) return;
        const fileList = Array.from(files);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (fileList.some(file => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))) {
            message.warning('Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP.');
            return;
        }
        if (uploadedImages.length + fileList.length > 5) {
            message.warning('Tối đa đính kèm 5 hình ảnh.');
            return;
        }

        setIsUploading(true);
        try {
            for (const file of fileList) {
                if (file.size > 10 * 1024 * 1024) {
                    message.error(`File ${file.name} vượt quá dung lượng tối đa 10MB.`);
                    continue;
                }
                const blobPreview = URL.createObjectURL(file);
                try {
                    const result = await uploadImageMutation.mutateAsync(file);
                    if (result?.url) {
                        setUploadedImages((prev) => [
                            ...prev,
                            { previewUrl: blobPreview, serverUrl: result.url },
                        ]);
                    } else {
                        URL.revokeObjectURL(blobPreview);
                    }
                } catch {
                    URL.revokeObjectURL(blobPreview);
                    throw new Error('Upload failed');
                }
            }
        } catch {
            message.error('Tải ảnh thất bại. Vui lòng thử lại!');
        } finally {
            setIsUploading(false);
        }
    };

    const handleRemoveImage = (index: number) => {
        setUploadedImages((prev) => {
            const target = prev[index];
            if (target?.previewUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(target.previewUrl);
            }
            return prev.filter((_, i) => i !== index);
        });
    };

    const handleSubmit = async () => {
        if (busy) return;
        if (!title.trim() || !description.trim()) {
            setTouched({ title: true, description: true });
            document.getElementById(!title.trim() ? 'fb-title' : 'fb-description')?.focus();
            return;
        }

        try {
            await createMutation.mutateAsync({
                type,
                priority,
                title: title.trim(),
                description: description.trim(),
                suggestedSolution: suggestedSolution.trim() || undefined,
                attachmentUrls: uploadedImages.length > 0 ? uploadedImages.map((i) => i.serverUrl) : undefined,
                browserInfo: navigator.userAgent,
                currentPageUrl: location.pathname + location.search,
            });

            message.success('Gửi phản hồi thành công! Cảm ơn bạn đã đóng góp.');
            resetForm();
            setActiveTab('my');
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Có lỗi xảy ra khi gửi phản hồi.';
            message.error(msg);
        }
    };

    const renderFeedbackItem = (item: FeedbackListItem) => (
        <button key={item.id} className="fb-item" onClick={() => setSelectedFeedbackId(item.id)}>
            <span className="fb-meta">
                <FeedbackCategory type={item.type} />
                <FeedbackState status={item.status} />
            </span>
            <strong>{item.title}</strong>
            <span className="fb-reference">{item.code} · {item.createdAt}</span>
            <RightOutlined />
        </button>
    );

    return (
        <AppDrawer open={open} onClose={onClose} title="Góp ý và báo lỗi" width={620} push={false} viewKey={activeTab}
            className="learner-feedback fb-compose"
            footer={<>
                <Button onClick={onClose}>{activeTab === 'create' ? 'Hủy' : 'Đóng'}</Button>
                {activeTab === 'create' && (
                    <Button type="primary" form={formId} htmlType="submit" icon={<SendOutlined />}
                        loading={createMutation.isPending} disabled={isUploading}>Gửi phản hồi</Button>
                )}
            </>}
            toolbar={
                <div className="fb-tabs" role="group" aria-label="Phản hồi">
                    {(['create', 'recent', 'my'] as const).map(tab => (
                        <button key={tab} aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
                            {{ create: 'Gửi mới', recent: 'Gần đây', my: 'Của tôi' }[tab]}
                        </button>
                    ))}
                </div>
            }>
            {activeTab === 'create' ? (
                <form id={formId} className="fb-form" noValidate onSubmit={event => { event.preventDefault(); void handleSubmit(); }}>
                    <fieldset>
                        <legend>Loại phản hồi</legend>
                        <div className="fb-options">
                            {(Object.keys(categories) as FeedbackType[]).map(key => {
                                const { icon: Icon, label } = categories[key];
                                return (
                                    <label key={key} data-choice={key} title={FEEDBACK_TYPES[key].description}>
                                        <input type="radio" name="feedback-type" value={key}
                                            checked={type === key} onChange={() => setType(key)} />
                                        <Icon />{label}
                                        {type === key && <CheckCircleFilled className="fb-check" />}
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>
                    <fieldset>
                        <legend>Mức độ ưu tiên</legend>
                        <div className="fb-options fb-levels">
                            {(Object.keys(FEEDBACK_PRIORITIES) as FeedbackPriority[]).map((key, index) => (
                                <label key={key} data-choice={key}>
                                    <input type="radio" name="feedback-priority" value={key}
                                        checked={priority === key} onChange={() => setPriority(key)} />
                                    <span className="flex items-end gap-0.5" aria-hidden="true">
                                        {[0, 1, 2, 3].map(bar => (
                                            <i key={bar} className="w-[3px] rounded-sm bg-[var(--choice)]"
                                                style={{ height: 5 + bar * 3, opacity: bar <= index ? 1 : 0.2 }} />
                                        ))}
                                    </span>
                                    {FEEDBACK_PRIORITIES[key].label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <div>
                        <label htmlFor="fb-title">Tiêu đề <small>{title.length}/250</small></label>
                        <Input id="fb-title" required maxLength={250} value={title}
                            status={invalidTitle ? 'error' : undefined} aria-invalid={invalidTitle}
                            aria-describedby={invalidTitle ? 'fb-title-error' : undefined}
                            onBlur={() => setTouched(prev => ({ ...prev, title: true }))}
                            placeholder={'Ví dụ: ' + categories[type].example}
                            onChange={event => setTitle(event.target.value)} />
                        {invalidTitle && <p className="mt-1 text-sm text-red-700" role="alert" id="fb-title-error">Nhập tiêu đề ngắn gọn cho phản hồi.</p>}
                    </div>
                    <div>
                        <label htmlFor="fb-description">Mô tả chi tiết</label>
                        <Input.TextArea id="fb-description" rows={3} required value={description}
                            status={invalidDescription ? 'error' : undefined} aria-invalid={invalidDescription}
                            aria-describedby={invalidDescription ? 'fb-description-error' : undefined}
                            onBlur={() => setTouched(prev => ({ ...prev, description: true }))}
                            placeholder={type === 'BUG' ? 'Bạn gặp lỗi ở bước nào? Điều gì đã xảy ra?' : 'Chia sẻ thêm về nội dung bạn muốn phản hồi.'}
                            onChange={event => setDescription(event.target.value)} />
                        {invalidDescription && <p className="mt-1 text-sm text-red-700" role="alert" id="fb-description-error">Nhập mô tả để đội ngũ hỗ trợ hiểu rõ vấn đề.</p>}
                    </div>
                    <details className="fb-solution" open={solutionOpen} onToggle={event => setSolutionOpen(event.currentTarget.open)}>
                        <summary><RightOutlined /> Đề xuất giải pháp <small>Không bắt buộc</small></summary>
                        <Input.TextArea aria-label="Đề xuất giải pháp" rows={2} value={suggestedSolution}
                            placeholder="Bạn muốn English4U cải thiện điều gì?"
                            onChange={event => setSuggestedSolution(event.target.value)} />
                    </details>
                    <div>
                        <label htmlFor="fb-upload">Ảnh đính kèm <small>{uploadedImages.length}/5 ảnh</small></label>
                        <input ref={fileInputRef} type="file" hidden multiple accept="image/png,image/jpeg,image/webp"
                            onChange={event => { if (event.target.files) void handleFileSelect(event.target.files); }} />
                        <button type="button" id="fb-upload" disabled={busy || uploadedImages.length >= 5}
                            onClick={() => fileInputRef.current?.click()}
                            onDragOver={event => event.preventDefault()}
                            onDrop={event => { event.preventDefault(); void handleFileSelect(event.dataTransfer.files); }}>
                            {isUploading ? <Spin size="small" /> : <PictureOutlined />}
                            <span>{isUploading ? 'Đang tải ảnh…' : uploadedImages.length === 5 ? 'Đã đủ 5 ảnh' : 'Chọn ảnh hoặc kéo thả vào đây'}
                                <small>PNG, JPG, WEBP · Tối đa 10 MB mỗi ảnh</small>
                            </span>
                        </button>
                        {uploadedImages.length > 0 && (
                            <div className="fb-images">
                                {uploadedImages.map((img, index) => (
                                    <div className="relative" key={img.previewUrl}>
                                        <img src={img.previewUrl} alt={`Ảnh đính kèm ${index + 1}`} />
                                        <Button size="small" shape="circle" danger type="primary" icon={<CloseOutlined />}
                                            aria-label={`Xóa ảnh ${index + 1}`} disabled={busy}
                                            onClick={() => handleRemoveImage(index)} />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </form>
            ) : list.isLoading ? (
                <Flex vertical align="center" justify="center" gap="middle" className="min-h-48 text-slate-600"><Spin />Đang tải phản hồi…</Flex>
            ) : list.isError && !list.data ? (
                <Flex vertical align="center" justify="center" gap="middle" className="min-h-48 text-slate-600">Không thể tải phản hồi.<Button onClick={() => list.refetch()}>Thử lại</Button></Flex>
            ) : items.length ? (
                <Flex vertical gap={14}>
                    <Flex justify="space-between" align="center" wrap>
                        <strong className="text-base">{activeTab === 'my' ? 'Phản hồi của tôi' : 'Phản hồi gần đây'}</strong>
                        <small>{list.data?.pages[0]?.totalCount} phản hồi</small>
                    </Flex>
                    {items.map(renderFeedbackItem)}
                    {hasNextPage && (
                        <Button ref={nextPage} loading={list.isFetchingNextPage}
                            onClick={() => void fetchNextPage({ cancelRefetch: false })}>
                            {isFetchNextPageError ? 'Tải thêm thất bại. Thử lại' : 'Tải thêm phản hồi'}
                        </Button>
                    )}
                </Flex>
            ) : (
                <Flex vertical align="center" justify="center" gap="middle" className="min-h-48 text-slate-600">
                    {activeTab === 'my' ? 'Bạn chưa gửi phản hồi nào.' : 'Chưa có phản hồi gần đây.'}
                    <Button onClick={() => setActiveTab('create')}>Gửi phản hồi mới</Button>
                </Flex>
            )}
            <FeedbackDetailDrawer open={open && !!selectedFeedbackId} feedbackId={selectedFeedbackId}
                onClose={() => setSelectedFeedbackId(null)} />
        </AppDrawer>
    );
};
