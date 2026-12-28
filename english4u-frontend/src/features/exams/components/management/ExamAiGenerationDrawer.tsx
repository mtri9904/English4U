import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Progress, Radio, Upload, message } from 'antd';
import { BookOutlined, FileTextOutlined, GlobalOutlined, ThunderboltOutlined, UploadOutlined } from '@ant-design/icons';
import { AppDrawer } from '@/components/AppDrawer';
import { useNavigate } from 'react-router-dom';
import { useGenerateExamAiMutation } from '@/features/exams/hooks/useExamQueries';
import { REALTIME_BROWSER_EVENT } from '@/features/realtime/hooks/useRealtimeSync';
import { useUnsavedChangesWarning } from '@/shared/hooks';

const modes = [
    { value: 'random', title: 'Để AI chọn', hint: 'Chủ đề học thuật ngẫu nhiên', icon: GlobalOutlined },
    { value: 'topic', title: 'Theo chủ đề', hint: 'Nhập chủ đề và yêu cầu của bạn', icon: BookOutlined },
    { value: 'document', title: 'Từ tài liệu', hint: 'Dựa trên nội dung tệp PDF hoặc TXT', icon: FileTextOutlined },
] as const;

type RealtimeEnvelope = {
    type?: string;
    payload?: unknown;
};

type PdfGenerationProgressPayload = {
    clientRequestId?: string | null;
    uploadId?: string;
    uploadedBy?: string;
    status?: string;
    progressPercent?: number;
    stage?: string;
    message?: string;
    passageNumber?: number | null;
    totalPassages?: number | null;
    examId?: string | null;
};

const RANDOM_UUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
};

export const ExamAiGenerationDrawer = () => {
    const navigate = useNavigate();
    const generateMutation = useGenerateExamAiMutation();

    const [form] = Form.useForm();
    const [inputMode, setInputMode] = useState<'random' | 'topic' | 'document'>('random');
    const [fileList, setFileList] = useState<any[]>([]);
    const [hasTopicText, setHasTopicText] = useState(false);


    const [activeClientId, setActiveClientId] = useState<string | null>(null);
    const [progress, setProgress] = useState<PdfGenerationProgressPayload | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);


    const [qualityMetrics, setQualityMetrics] = useState<{
        accuracy?: number;
        passages?: Array<{
            num: number;
            fk: number;
            fog: number;
            words: number;
            awl: number;
        }>;
    } | null>(null);

    const isDirty = (
        progress?.status !== 'completed' &&
        (isGenerating || progress?.status === 'processing' || fileList.length > 0 || hasTopicText)
    );

    const { ConfirmationModal } = useUnsavedChangesWarning({
        isDirty,
        title: 'Đóng phần tạo đề bằng AI?',
        message: isGenerating || progress?.status === 'processing'
            ? 'Tiến trình AI sinh đề thi IELTS đang diễn ra. Nếu rời khỏi trang lúc này, tiến trình có thể bị gián đoạn và dữ liệu chưa được lưu. Bạn có chắc chắn muốn rời đi?'
            : 'Bạn đã tải lên tệp hoặc nhập thông tin tạo đề. Rời khỏi trang lúc này sẽ làm mất toàn bộ nội dung bạn vừa chuẩn bị. Bạn có chắc chắn muốn rời đi?',
    });

    useEffect(() => {
        const handleRealtimeEvent = (event: Event) => {
            const customEvent = event as CustomEvent<RealtimeEnvelope>;
            const detail = customEvent.detail;
            if (!detail || detail.type !== 'exam.pdf-generation.progress' || !detail.payload) {
                return;
            }

            const payload = detail.payload as PdfGenerationProgressPayload;
            const eventClientRequestId = payload.clientRequestId?.trim() || null;
            const activeId = activeClientId?.trim() || null;

            if (activeId && eventClientRequestId && activeId.toLowerCase() === eventClientRequestId.toLowerCase()) {
                setProgress(payload);
                if (payload.status === 'completed') {
                    setIsGenerating(false);
                    message.success('Sinh đề thi IELTS thành công!');
                } else if (payload.status === 'failed') {
                    setIsGenerating(false);
                    message.error(payload.message || 'Sinh đề thất bại do lỗi hệ thống.');
                }
            }
        };

        window.addEventListener(REALTIME_BROWSER_EVENT, handleRealtimeEvent as EventListener);
        return () => {
            window.removeEventListener(REALTIME_BROWSER_EVENT, handleRealtimeEvent as EventListener);
        };
    }, [activeClientId]);

    const handleStartGeneration = async (values: any) => {
        const clientReqId = RANDOM_UUID();
        setActiveClientId(clientReqId);
        setIsGenerating(true);
        setQualityMetrics(null);
        setProgress({
            clientRequestId: clientReqId,
            status: 'processing',
            progressPercent: 1,
            stage: 'uploading',
            message: 'Đang gửi yêu cầu khởi tạo luồng sinh đề thi...',
        });

        try {
            const file = inputMode === 'document' && fileList.length > 0 ? (fileList[0].originFileObj || fileList[0]) : null;
            await generateMutation.mutateAsync({
                file,
                inputMode,
                topicDescription: inputMode === 'topic' ? values.topicDescription : undefined,
                languageCode: 'en',
                clientRequestId: clientReqId,
            });
        } catch (error: any) {
            setIsGenerating(false);
            setProgress((prev) => ({
                ...prev,
                status: 'failed',
                message: error?.response?.data?.message || 'Có lỗi xảy ra khi bắt đầu tiến trình sinh đề.',
            }));
        }
    };

    const handleBeforeUpload = (file: File) => {
        const isPdfOrTxt = file.type === 'application/pdf' || file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.pdf');
        if (!isPdfOrTxt) {
            message.error('Hệ thống chỉ hỗ trợ tệp PDF hoặc tệp văn bản thô (.txt)!');
            return Upload.LIST_IGNORE;
        }
        setFileList([{
            uid: (file as any).uid || RANDOM_UUID(),
            name: file.name,
            status: 'done',
            originFileObj: file
        }]);
        return false;
    };


    useEffect(() => {
        if (progress?.status === 'completed' && progress.examId) {
            void fetchExamQuality(progress.examId);
        }
    }, [progress?.status, progress?.examId]);

    const fetchExamQuality = async (examId: string) => {
        try {
            const { axiosInstance } = await import('@/apis/axios.instance');
            const res = await axiosInstance.get<any>(`/exam/${examId}`);
            const description = res.data?.description || '';


            const accuracyMatch = /Validator Agent Accuracy:\s*([\d\.]+)%/.exec(description);
            const accuracy = accuracyMatch ? parseFloat(accuracyMatch[1]) : undefined;

            const passages: any[] = [];
            const passageRegex = /Passage (\d+) Quality Log[^:]*:\s*- Flesch-Kincaid Grade:\s*([\d\.]+)\s*- Gunning Fog:\s*([\d\.]+)\s*- Word Count:\s*(\d+)\s*- AWL Ratio:\s*([\d\.]+)%/g;
            let match;
            while ((match = passageRegex.exec(description)) !== null) {
                passages.push({
                    num: parseInt(match[1]),
                    fk: parseFloat(match[2]),
                    fog: parseFloat(match[3]),
                    words: parseInt(match[4]),
                    awl: parseFloat(match[5]),
                });
            }

            if (accuracy !== undefined || passages.length > 0) {
                setQualityMetrics({ accuracy, passages });
            }
        } catch (err) {
            console.error('Failed to load quality metrics', err);
        }
    };


    const close = () => navigate('/admin/exams', { replace: true });
    const completed = progress?.status === 'completed';
    const failed = progress?.status === 'failed';
    return (
        <>
            <AppDrawer
                open
                title="Tạo đề bằng AI"
                styles={{ header: { background: '#edf5ff' } }}
                onClose={close}
                viewKey={progress?.status}
                footer={<>
                    <Button size="large" onClick={close}>{progress ? 'Đóng' : 'Hủy'}</Button>
                    {completed && progress?.examId && (
                        <Button type="primary" size="large" onClick={() => navigate(`/admin/exams/${progress.examId}`)}>
                            Xem đề vừa tạo
                        </Button>
                    )}
                    {progress && !isGenerating && (
                        <Button size="large" onClick={() => {
                            setActiveClientId(null);
                            setProgress(null);
                            if (completed) {
                                setFileList([]);
                                setHasTopicText(false);
                                setInputMode('random');
                                form.resetFields();
                            }
                        }}>{completed ? 'Tạo đề khác' : 'Chỉnh lại'}</Button>
                    )}
                    {!progress && <Button type="primary" size="large" icon={<ThunderboltOutlined />}
                        disabled={inputMode === 'document' && !fileList.length}
                        onClick={() => form.submit()}>Tạo đề</Button>}
                </>}
            >
                <div className="mb-6 rounded-xl bg-[#12376f] px-5 py-5 text-white">
                    <h3 className="text-xl font-bold">IELTS Academic Reading</h3>
                    <p className="mt-1 text-blue-100">Biên soạn 3 bài đọc mới bằng tiếng Anh và câu hỏi đi kèm.</p>
                </div>
                <Form style={{ display: progress ? 'none' : undefined }} form={form} layout="vertical" onFinish={handleStartGeneration}
                    onValuesChange={(_, values) => setHasTopicText(Boolean(values.topicDescription?.trim()))}>
                    <h3 id="exam-source" className="mb-3 text-base font-bold">Chọn nguồn nội dung</h3>
                    <Radio.Group aria-labelledby="exam-source" value={inputMode}
                        onChange={event => setInputMode(event.target.value)} className="mb-5! grid! gap-3">
                        {modes.map(({ value, title, hint, icon: Icon }) => (
                            <Radio key={value} value={value}
                                className={`m-0! rounded-xl border! border-solid! p-3! ${inputMode === value ? 'border-blue-600! bg-blue-50' : 'border-slate-200!'}`}>
                                <span className="flex items-center gap-3">
                                    <Icon className="text-xl! text-blue-600!" />
                                    <span><strong className="block">{title}</strong><span className="text-slate-600">{hint}</span></span>
                                </span>
                            </Radio>
                        ))}
                    </Radio.Group>
                    {inputMode === 'topic' && (
                        <Form.Item name="topicDescription" label="Mô tả chủ đề"
                            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập chủ đề.' }]}>
                            <Input.TextArea rows={5} placeholder="Ví dụ: Ảnh hưởng của biến đổi khí hậu đến các rạn san hô." />
                        </Form.Item>
                    )}
                    {inputMode === 'document' && (
                        <Upload.Dragger accept=".pdf,.txt" beforeUpload={handleBeforeUpload} fileList={fileList}
                            onRemove={() => setFileList([])} maxCount={1}>
                            <UploadOutlined className="mb-2 text-2xl! text-blue-600!" />
                            <p>Chọn hoặc kéo thả tài liệu vào đây</p>
                        </Upload.Dragger>
                    )}
                    <p className="mt-5 border-t border-slate-200 pt-4 leading-6 text-slate-600">Kiểm tra nội dung và đáp án do AI tạo trước khi xuất bản đề.</p>
                </Form>
                {progress && <section aria-live="polite" className="grid gap-4">
                    <h3 className="text-lg font-bold">{completed ? 'Đã tạo đề' : failed ? 'Chưa tạo được đề' : 'Đang biên soạn đề'}</h3>
                    <Progress percent={completed ? 100 : progress.progressPercent} status={failed ? 'exception' : completed ? 'success' : 'active'} />
                    {progress.passageNumber != null && <strong>Bài đọc {progress.passageNumber} / {progress.totalPassages ?? 3}</strong>}
                    {failed ? <Alert type="error" showIcon message={progress.message} /> : <p>{progress.message}</p>}
                    {completed && qualityMetrics && <>
                        {qualityMetrics.accuracy != null && <strong>Độ chính xác theo AI kiểm tra: {qualityMetrics.accuracy.toFixed(1)}%</strong>}
                        {qualityMetrics.passages?.map(p => <div key={p.num} className="rounded-xl bg-slate-50 p-4">
                            <strong>Bài đọc {p.num} · {p.words} từ</strong>
                            <p>FK Grade {p.fk.toFixed(1)} · Gunning Fog {p.fog.toFixed(1)} · Từ học thuật {p.awl.toFixed(1)}%</p>
                        </div>)}
                    </>}
                </section>}
            </AppDrawer>
            <ConfirmationModal />
        </>
    );
};
