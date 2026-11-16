import { useQuery } from '@tanstack/react-query';
import { activityLogService } from '../services/activityLog.service';
import type { ActivityLogPagedRequest } from '../types/activityLog.types';

export const ACTIVITY_LOG_QUERY_KEYS = {
    PAGED: (params: ActivityLogPagedRequest) => ['admin', 'activity-logs', params] as const,
    STATS: ['admin', 'activity-logs', 'stats'] as const,
    DETAIL: (id?: string) => ['admin', 'activity-logs', 'detail', id] as const,
};

export const useAdminActivityLogsQuery = (
    params: ActivityLogPagedRequest,
    options?: { enabled?: boolean }
) => {
    return useQuery({
        queryKey: ACTIVITY_LOG_QUERY_KEYS.PAGED(params),
        queryFn: () => activityLogService.getPagedLogs(params),
        enabled: options?.enabled ?? true,
        staleTime: 10_000,
    });
};

export const useAdminActivityLogStatsQuery = (options?: { enabled?: boolean }) => {
    return useQuery({
        queryKey: ACTIVITY_LOG_QUERY_KEYS.STATS,
        queryFn: () => activityLogService.getStats(),
        enabled: options?.enabled ?? true,
        staleTime: 30_000,
    });
};

export const useAdminActivityLogDetailQuery = (id?: string, options?: { enabled?: boolean }) => {
    return useQuery({
        queryKey: ACTIVITY_LOG_QUERY_KEYS.DETAIL(id),
        queryFn: () => {
            if (!id) throw new Error('Log ID is required');
            return activityLogService.getLogById(id);
        },
        enabled: (options?.enabled ?? true) && !!id,
        staleTime: 30_000,
    });
};
