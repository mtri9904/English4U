import React from 'react';
import { Alert, Skeleton } from 'antd';
import {
    CheckCircleOutlined,
    ClockCircleOutlined,
    EditOutlined,
    FileTextOutlined,
} from '@ant-design/icons';

export interface ExamOverviewData {
    total: number;
    published: number;
    draft: number;
    avgDuration: number;
}

interface ExamOverviewStatsProps {
    overview: ExamOverviewData;
    isLoading?: boolean;
    failed: boolean;
}

export const ExamOverviewStats: React.FC<ExamOverviewStatsProps> = ({ overview, isLoading, failed }) => {
    if (failed) return <Alert type="warning" showIcon message="Không tải được thống kê kho đề." />;
    const items = [
        { label: 'Tổng đề thi', value: overview.total, icon: FileTextOutlined, tone: 'bg-blue-50 text-blue-700' },
        { label: 'Đã xuất bản', value: overview.published, icon: CheckCircleOutlined, tone: 'bg-emerald-50 text-emerald-700' },
        { label: 'Bản nháp', value: overview.draft, icon: EditOutlined, tone: 'bg-amber-50 text-amber-700' },
        { label: 'Thời lượng TB', value: overview.avgDuration + ' phút', icon: ClockCircleOutlined, tone: 'bg-violet-50 text-violet-700' },
    ];
    return <dl className="grid grid-cols-2 gap-px bg-[#e6edf6] @[650px]:grid-cols-4">
        {items.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="grid grid-cols-[auto_1fr] items-center gap-x-2 bg-white p-3 @[900px]:gap-x-3 @[900px]:p-5">
                <dt className="contents">
                    <span className={'row-span-2 grid size-8 place-items-center rounded-xl text-base @[900px]:size-10 @[900px]:text-xl ' + tone}><Icon /></span>
                    <span className="text-[13px] text-slate-600">{label}</span>
                </dt>
                <dd className="text-xl font-bold tabular-nums @[900px]:text-2xl">
                    {isLoading ? <Skeleton.Input active size="small" style={{ minWidth: 48, width: 48 }} /> : value}
                </dd>
            </div>
        ))}
    </dl>;
};
