export interface UserGamificationDto {
    experiencePoints: number;
    currentLevel: number;
    currentLevelStartExperience: number;
    nextLevelExperience: number;
    experienceToNextLevel: number;
    levelProgressPercent: number;
    dailyStreakCount: number;
    longestStreakCount: number;
    lastActivityAt: string | null;
}

export interface UserLearningSnapshotDto {
    completedSessionCount: number;
    uniqueExamCompletedCount: number;
    averageBandScore: number | null;
    bestBandScore: number | null;
    totalPracticeMinutes: number;
}

export interface UserProfileRecentExamDto {
    sessionId: string;
    examId: string;
    examTitle: string;
    skillType: string;
    completedAt: string;
    bandScore: number | null;
}

export interface UserProfileDto {
    id: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
    phone: string | null;
    department: string | null;
    position: string | null;
    notes: string | null;
    isActive: boolean;
    lastLoginAt: string | null;
    lastSeenAt?: string | null;
    isOnline?: boolean;
    role: string | null;
    createdAt: string;
    gamification: UserGamificationDto;
    learning: UserLearningSnapshotDto;
    recentExamActivities: UserProfileRecentExamDto[];
}

export interface UpdateProfileRequest {
    displayName: string;
    avatarUrl?: string;
    phone?: string;
    department?: string;
    position?: string;
    notes?: string;
    bio?: string;
}

export interface ChangePasswordRequest {
    oldPassword: string;
    newPassword: string;
}

export interface UserOverviewDto {
    id: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
    phone: string | null;
    isActive: boolean;
    isOnline: boolean;
    createdAt: string;
    lastLoginAt: string | null;
    lastSeenAt: string | null;
    roleName: string;
    currentLevel: string | null;
    averageScore: number | null;
}

export interface UserDetailDto extends UserOverviewDto {
    department: string | null;
    position: string | null;
    notes: string | null;
    totalExamsTaken: number;
    recentSessions: UserSessionHistoryDto[];
}

export interface UserSessionHistoryDto {
    sessionId: string;
    examTitle: string;
    completedAt: string;
    score: number | null;
}

export interface UserManagementStatsDto {
    totalUsers: number;
    activeUsers: number;
    onlineUsers: number;
    globalAverageScore: number | null;
}

export type AdminUserStatsDto = UserManagementStatsDto;
export type AdminUserListItemDto = UserOverviewDto;
export type AdminUserDetailDto = UserDetailDto;

export interface UserPagedRequest {
    pageNumber?: number;
    pageSize?: number;
    searchTerm?: string;
    isActive?: boolean;
    sortBy?: string;
    sortDescending?: boolean;
}

export interface PagedResult<T> {
    items: T[];
    totalCount: number;
    pageNumber: number;
    pageSize: number;
}
