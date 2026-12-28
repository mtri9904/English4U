export interface ActivityLogListItem {
    id: string;
    createdAt: string;
    userId?: string | null;
    userName: string;
    userAvatarUrl?: string | null;
    userEmail?: string | null;
    userRole?: string | null;
    subsystem: string;
    action: string;
    targetId?: string | null;
    targetName: string;
    changedProperties?: string | null;
    description: string;
    changesCount: number;
}

export interface ActivityLogDetail extends ActivityLogListItem {
    oldValuesJson?: string | null;
    newValuesJson?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    additionalMetadataJson?: string | null;
}

export interface ActivityLogPagedRequest {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    subsystem?: string;
    action?: string;
    fromDate?: string;
    toDate?: string;
    userId?: string;
}

export interface ActivityLogPagedResult {
    items: ActivityLogListItem[];
    totalCount: number;
    pageNumber: number;
    pageSize: number;
}

export interface ActivityLogStats {
    totalLogs: number;
    todayLogs: number;
    adminActions: number;
    systemActions: number;
    subsystemBreakdown: Record<string, number>;
}
