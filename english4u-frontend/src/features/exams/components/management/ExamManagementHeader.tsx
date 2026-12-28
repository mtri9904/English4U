import React from 'react';
import { Button } from 'antd';
import {
    FilePdfOutlined,
    PlusOutlined,
    ThunderboltOutlined,
} from '@ant-design/icons';

interface ExamManagementHeaderProps {
    isPdfGenerationLocked: boolean;
    pdfJobPercent: number;
    onGenerateAi: () => void;
    onOpenPdfModal: () => void;
    onCreateExam: () => void;
}

export const ExamManagementHeader: React.FC<ExamManagementHeaderProps> = ({
    isPdfGenerationLocked,
    pdfJobPercent,
    onGenerateAi,
    onOpenPdfModal,
    onCreateExam,
}) => {
    return (
        <header className="relative isolate flex flex-wrap items-center justify-between gap-5 overflow-hidden bg-[#103365] px-5 py-6 @[700px]:px-7">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[url('/images/admin-exam-sky.svg')] bg-cover bg-center" />
            <img alt="" src="/images/admin-exam-sheet.svg"
                className="pointer-events-none absolute right-0 top-3 -z-10 w-24 @[480px]:right-2 @[480px]:w-32 @[600px]:top-auto @[600px]:bottom-0 @[600px]:w-48 @[1020px]:left-[48%] @[1020px]:right-auto @[1020px]:-translate-x-1/2 @[1200px]:w-56" />
            <div className="pr-16 @[480px]:pr-28 @[600px]:pr-0">
                <h1 className="text-2xl font-bold tracking-tight text-white @[700px]:text-[30px]">Quản lý đề thi</h1>
                <p className="mt-1 text-blue-100">Soạn đề, xem lịch sử phiên bản và quản lý xuất bản.</p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2 @[550px]:flex @[1020px]:w-auto">
                <Button className="h-10! px-2!" icon={<ThunderboltOutlined />} onClick={onGenerateAi}>Tạo bằng AI</Button>
                <Button className="h-10! px-2! disabled:bg-blue-100! disabled:text-blue-900!" icon={<FilePdfOutlined />}
                    disabled={isPdfGenerationLocked} onClick={onOpenPdfModal}>
                    {isPdfGenerationLocked ? `Đang tạo ${pdfJobPercent}%` : 'Nhập PDF'}
                </Button>
                <Button type="primary" className="col-span-2 h-10! border-transparent! bg-[#ffca55]! font-semibold! text-[#102853]! hover:bg-[#ffdb85]! active:bg-[#ffb82e]!" icon={<PlusOutlined />} onClick={onCreateExam}>Tạo đề mới</Button>
            </div>
        </header>
    );
};
