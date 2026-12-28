import { AppDrawer } from '@/components/AppDrawer';
import React from 'react';
import { Alert, Button, Upload, message } from 'antd';
import { FilePdfOutlined, UploadOutlined } from '@ant-design/icons';

interface ExamPdfUploadDrawerProps {
    open: boolean;
    selectedPdfFile: File | null;
    isPdfGenerationLocked: boolean;
    isPending: boolean;
    onSelectFile: (file: File | null) => void;
    onCancel: () => void;
    onStartGenerate: () => void;
}

export const ExamPdfUploadDrawer: React.FC<ExamPdfUploadDrawerProps> = ({
    open,
    selectedPdfFile,
    isPdfGenerationLocked,
    isPending,
    onSelectFile,
    onCancel,
    onStartGenerate,
}) => {
    const busy = isPending || isPdfGenerationLocked;
    return (
        <AppDrawer
            title="Nhập đề từ PDF"
            open={open}
            onClose={onCancel}
            destroyOnClose
            styles={{ header: { background: '#fff4ed' } }}
            footer={<>
                <Button size="large" onClick={onCancel}>Hủy</Button>
                <Button size="large" type="primary" icon={<UploadOutlined />}
                    disabled={!selectedPdfFile || busy} onClick={onStartGenerate}>Nhập đề</Button>
            </>}
        >
            <div className="grid min-w-0 gap-5 text-[#102853]">
                <div>
                    <h3 className="mb-1 text-lg font-bold">IELTS Reading</h3>
                    <p className="leading-6 text-slate-600">Chọn đề có sẵn để hệ thống tách bài đọc và câu hỏi từ tài liệu.</p>
                </div>
                {busy && <Alert type="info" showIcon message="Hãy chờ tệp hiện tại xử lý xong trước khi nhập đề khác." />}
                <Upload.Dragger
                    accept=".pdf" maxCount={1} disabled={busy}
                    beforeUpload={file => {
                        if (!/\.pdf$/i.test(file.name)) {
                            message.error('Vui lòng chọn tệp PDF.');
                            return Upload.LIST_IGNORE;
                        }
                        onSelectFile(file);
                        return false;
                    }}
                    showUploadList={false}
                >
                    <div className="grid min-w-0 justify-items-center gap-2 px-4 py-7">
                        <FilePdfOutlined className="mb-2 rounded-2xl bg-orange-100 p-4 text-3xl! text-orange-700!" />
                        <strong className="max-w-full text-base wrap-anywhere">{selectedPdfFile?.name || 'Chọn hoặc kéo thả tệp PDF vào đây'}</strong>
                        <span className="text-slate-600">{selectedPdfFile
                            ? (selectedPdfFile.size / 1048576).toFixed(2) + ' MB · Chọn tệp khác'
                            : 'Mỗi lần nhập một đề'}</span>
                    </div>
                </Upload.Dragger>
                {selectedPdfFile && <Button className="justify-self-center" onClick={() => onSelectFile(null)}>Bỏ tệp đã chọn</Button>}
                <aside className="rounded-xl bg-blue-50 p-4 leading-6">
                    <strong>Sau khi nhập đề</strong>
                    <p className="mt-1">Bạn có thể tiếp tục quản lý đề trong lúc tệp được xử lý. Hãy kiểm tra câu hỏi và đáp án trước khi xuất bản.</p>
                </aside>
            </div>
        </AppDrawer>
    );
};
