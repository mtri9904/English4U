import React, { useState, useMemo, useCallback } from 'react';
import { Typography, message } from 'antd';
import {
    HistoryOutlined,
} from '@ant-design/icons';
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

const { Title, Paragraph } = Typography;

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

    // Search debounce
    const handleSearchChange = useCallback((val: string) => {
        setSearch(val);
        const timer = setTimeout(() => {
            setDebouncedSearch(val);
            setPageNumber(1);
        }, 400);
        return () => clearTimeout(timer);
    }, []);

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
        isLoading: isLogsLoading,
        isFetching: isLogsFetching,
        refetch: refetchLogs,
    } = useAdminActivityLogsQuery(queryParams);

    const {
        data: statsData,
        isLoading: isStatsLoading,
        refetch: refetchStats,
    } = useAdminActivityLogStatsQuery();

    const {
        data: selectedDetail,
        isLoading: isDetailLoading,
    } = useAdminActivityLogDetailQuery(selectedLogId ?? undefined, {
        enabled: !!selectedLogId && isDrawerOpen,
    });

    const handleRefresh = async () => {
        try {
            await Promise.all([refetchLogs(), refetchStats()]);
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
        <div style={{ padding: '4px 0 24px', maxWidth: 1440, margin: '0 auto' }}>
            {/* Page Header */}
            <div style={{ marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <HistoryOutlined style={{ fontSize: '1.75rem', color: '#2563eb' }} />
                    <Title level={2} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
                        Nhật ký hoạt động
                    </Title>
                </div>
                <Paragraph style={{ margin: '6px 0 0', color: '#64748b', fontSize: '0.9rem' }}>
                    Theo dõi, rà soát toàn bộ lịch sử thao tác của quản trị viên và các tiến trình đồng bộ hệ thống.
                </Paragraph>
            </div>

            {/* KPI Stats Row */}
            <ActivityLogStatsRow
                stats={statsData}
                isLoading={isStatsLoading}
            />

            {/* Filters */}
            <ActivityLogFilterBar
                search={search}
                onSearchChange={handleSearchChange}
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
                onRefresh={handleRefresh}
                isRefreshing={isLogsFetching}
            />

            {/* Table */}
            <ActivityLogTable
                logs={pagedData?.items ?? []}
                totalCount={pagedData?.totalCount ?? 0}
                pageNumber={pageNumber}
                pageSize={pageSize}
                isLoading={isLogsLoading}
                onPageChange={handlePageChange}
                onViewDetail={handleViewDetail}
            />

            {/* Detail Drawer */}
            <ActivityLogDetailDrawer
                open={isDrawerOpen}
                onClose={handleCloseDrawer}
                logDetail={selectedDetail}
                isLoading={isDetailLoading}
            />
        </div>
    );
};
