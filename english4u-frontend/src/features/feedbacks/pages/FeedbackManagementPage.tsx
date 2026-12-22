import React, { useState } from 'react';
import { AdminBanner } from '@/components/AdminRecords';
import '@/layouts/admin-interactions.css';
import '../components/feedback.css';
import { PageErrorState } from '@/components';
import { useUrlFilters } from '@/shared/hooks';
import type { FeedbackListItem } from '../types/feedback.types';
import {
    useAdminFeedbackStatsQuery,
    useAdminFeedbacksQuery,
} from '../hooks/useFeedbackQueries';
import { AdminFeedbackStatsRow } from '../components/admin/AdminFeedbackStatsRow';
import { AdminFeedbackFilterBar } from '../components/admin/AdminFeedbackFilterBar';
import { AdminFeedbackTable } from '../components/admin/AdminFeedbackTable';
import { AdminFeedbackDrawer } from '../components/admin/AdminFeedbackDrawer';

interface FeedbackUrlFilters {
    search: string;
    status: string;
    type: string;
    priority: string;
    page: number;
    pageSize: number;
}

const DEFAULT_FILTERS: FeedbackUrlFilters = {
    search: '',
    status: 'ALL',
    type: 'ALL',
    priority: 'ALL',
    page: 1,
    pageSize: 10,
};

export const FeedbackManagementPage: React.FC = () => {
    const { filters, resetFilters, setFilter, setFilters, getSearchInputValue } = useUrlFilters<FeedbackUrlFilters>({
        defaultValues: DEFAULT_FILTERS,
        pageKey: 'page',
    });

    const [selectedFeedbackId, setSelectedFeedbackId] = useState<string | null>(null);

    const { data: stats, isLoading: isStatsLoading, refetch: refetchStats } = useAdminFeedbackStatsQuery();
    const {
        data: pagedData,
        isLoading: isListLoading,
        isError: isListError,
        isFetching: isListFetching,
        refetch: refetchList,
    } = useAdminFeedbacksQuery({
        pageNumber: filters.page,
        pageSize: filters.pageSize,
        search: filters.search || undefined,
        status: filters.status !== 'ALL' ? filters.status : undefined,
        type: filters.type !== 'ALL' ? filters.type : undefined,
        priority: filters.priority !== 'ALL' ? filters.priority : undefined,
    });

    const handleRefresh = () => {
        refetchList();
        refetchStats();
    };

    return (
        <div className="interaction-page">
            <section className="overflow-hidden rounded-2xl border border-[#dfe7f2] bg-white">
                <AdminBanner variant="feedback" heading="Phản hồi và báo lỗi"
                    description="Phân loại yêu cầu, kiểm tra mức ưu tiên và theo dõi tiến độ xử lý."
                    refreshing={isListFetching} onRefresh={handleRefresh} />
                <AdminFeedbackStatsRow stats={stats} isLoading={isStatsLoading} active={filters.status}
                    onChange={value => setFilter('status', value)} />
            </section>
            <section className="interaction-panel">
                <h2 className="pt-5 text-lg font-bold tracking-tight" aria-live="polite">
                    {isListError || !pagedData ? 'Hộp thư phản hồi' : pagedData.totalCount.toLocaleString('vi-VN') + ' phản hồi'}
                </h2>
                <AdminFeedbackFilterBar onReset={resetFilters} filters={filters} setFilter={setFilter} getSearchInputValue={getSearchInputValue} />
                {isListError ? (
                    <PageErrorState
                        title="Không thể tải danh sách phản hồi"
                        subTitle="Đã có sự cố khi kết nối tới máy chủ. Vui lòng bấm thử lại."
                        status="warning"
                        onRetry={() => handleRefresh()}
                    />
                ) : (
                    <AdminFeedbackTable
                        pagedData={pagedData}
                        isLoading={isListLoading}
                        page={filters.page}
                        pageSize={filters.pageSize}
                        onPageChange={(page, pageSize) => setFilters({ page, pageSize })}
                        onSelectFeedback={(item: FeedbackListItem) => setSelectedFeedbackId(item.id)}
                    />
                )}

            </section>
            {/* Resolution Drawer */}
            <AdminFeedbackDrawer
                open={!!selectedFeedbackId}
                feedbackId={selectedFeedbackId}
                onClose={() => setSelectedFeedbackId(null)}
                onSuccess={handleRefresh}
            />
        </div>
    );
};
