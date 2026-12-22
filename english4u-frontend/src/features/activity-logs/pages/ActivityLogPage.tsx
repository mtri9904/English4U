import React, { useState, useMemo, useEffect } from 'react';
import { Alert, Button, message } from 'antd';
import type { Dayjs } from 'dayjs';
import {
    useAdminActivityLogsQuery,
    useAdminActivityLogStatsQuery,
    useAdminActivityLogDetailQuery,
} from '../hooks/useActivityLogQueries';
import { ActivityLogStatsRow } from '../components/ActivityLogStatsRow';
import { ActivityLogFilterBar } from '../components/ActivityLogFilterBar';
import { ActivityLogTable } from '../components/ActivityLogTable';
import { ActivityLogDetailDrawer } from '../components/ActivityLogDetailDrawer';
import type { ActivityLogListItem, ActivityLogPagedRequest } from '../types/activityLog.types';

import '@/layouts/admin-interactions.css';

export const ActivityLogPage: React.FC = () => {
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [subsystem, setSubsystem] = useState<string | undefined>(undefined);
    const [action, setAction] = useState<string | undefined>(undefined);
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

    const [pageNumber, setPageNumber] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(10);

    const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

    useEffect(() => {
        if (search === debouncedSearch) return;
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPageNumber(1);
        }, 400);
        return () => clearTimeout(timer);
    }, [search, debouncedSearch]);

    const queryParams: ActivityLogPagedRequest = useMemo(() => ({
        pageNumber,
        pageSize,
        search: debouncedSearch.trim() || undefined,
        subsystem: subsystem && subsystem !== 'ALL' ? subsystem : undefined,
        action: action && action !== 'ALL' ? action : undefined,
        fromDate: dateRange?.[0] ? dateRange[0].startOf('day').toISOString() : undefined,
        toDate: dateRange?.[1] ? dateRange[1].endOf('day').toISOString() : undefined,
    }), [pageNumber, pageSize, debouncedSearch, subsystem, action, dateRange]);

    const {
        data: pagedData,
        isError: logsFailed,
        isLoading: isLogsLoading,
        isFetching: isLogsFetching,
        refetch: refetchLogs,
    } = useAdminActivityLogsQuery(queryParams);

    const {
        data: statsData,
        isError: statsFailed,
        isFetching: isStatsFetching,
        refetch: refetchStats,
    } = useAdminActivityLogStatsQuery();

    const {
        data: selectedDetail,
        refetch: retryDetail,
        isLoading: isDetailLoading,
    } = useAdminActivityLogDetailQuery(selectedLogId ?? undefined, {
        enabled: !!selectedLogId && isDrawerOpen,
    });

    const handleRefresh = async () => {
        try {
            await Promise.all([refetchLogs({ throwOnError: true }), refetchStats({ throwOnError: true })]);
            message.success('Đã làm mới dữ liệu nhật ký hoạt động.');
        } catch {
            message.error('Không thể làm mới dữ liệu.');
        }
    };

    const handleReset = () => {
        setSearch('');
        setDebouncedSearch('');
        setSubsystem(undefined);
        setAction(undefined);
        setDateRange(null);
        setPageNumber(1);
        message.info('Đã đặt lại tất cả bộ lọc.');
    };

    const handlePageChange = (page: number, size: number) => {
        setPageNumber(page);
        setPageSize(size);
    };

    const handleViewDetail = (log: ActivityLogListItem) => {
        setSelectedLogId(log.id);
        setIsDrawerOpen(true);
    };

    const handleCloseDrawer = () => {
        setIsDrawerOpen(false);
        setSelectedLogId(null);
    };

    return (
        <div className="interaction-page">
            <ActivityLogStatsRow stats={statsData} refreshing={isLogsFetching || isStatsFetching}
                failed={statsFailed} onRefresh={handleRefresh} />

            <section className="interaction-panel">
                <ActivityLogFilterBar
                    total={logsFailed ? undefined : pagedData?.totalCount}
                    search={search}
                    onSearchChange={setSearch}
                    subsystem={subsystem}
                    onSubsystemChange={(val) => {
                        setSubsystem(val);
                        setPageNumber(1);
                    }}
                    action={action}
                    onActionChange={(val) => {
                        setAction(val);
                        setPageNumber(1);
                    }}
                    dateRange={dateRange}
                    onDateRangeChange={(dates) => {
                        setDateRange(dates);
                        setPageNumber(1);
                    }}
                    onReset={handleReset}
                />

                {logsFailed ? <Alert type="error" showIcon message="Không tải được nhật ký."
                    action={<Button onClick={() => refetchLogs()}>Thử lại</Button>} /> :
                <ActivityLogTable
                    logs={pagedData?.items ?? []}
                    totalCount={pagedData?.totalCount ?? 0}
                    pageNumber={pageNumber}
                    pageSize={pageSize}
                    isLoading={isLogsLoading}
                    onPageChange={handlePageChange}
                    onViewDetail={handleViewDetail}
                />}
            </section>

            <ActivityLogDetailDrawer
                open={isDrawerOpen}
                onClose={handleCloseDrawer}
                onRetry={() => retryDetail()}
                logDetail={selectedDetail}
                isLoading={isDetailLoading}
            />
        </div>
    );
};
