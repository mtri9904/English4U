import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';
import type {
    ActivityLogDetail,
    ActivityLogPagedRequest,
    ActivityLogPagedResult,
    ActivityLogStats,
} from '../types/activityLog.types';

export const activityLogService = {
    getPagedLogs: async (params: ActivityLogPagedRequest): Promise<ActivityLogPagedResult> => {
        return callApi<ActivityLogPagedResult>(ApiRouters.AUDIT_LOG.ADMIN_BASE, params, 'get');
    },

    getStats: async (): Promise<ActivityLogStats> => {
        return callApi<ActivityLogStats>(ApiRouters.AUDIT_LOG.ADMIN_STATS, undefined, 'get');
    },

    getLogById: async (id: string): Promise<ActivityLogDetail> => {
        return callApi<ActivityLogDetail>(ApiRouters.AUDIT_LOG.ADMIN_BY_ID(id), undefined, 'get');
    },
};
