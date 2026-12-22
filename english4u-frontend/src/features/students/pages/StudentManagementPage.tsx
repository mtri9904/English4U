import { useMemo, useState, useCallback } from 'react';
import { Avatar, Badge, Button, message, Modal, Popconfirm, Select, Tag } from 'antd';
import { TeamOutlined, UnlockOutlined, GlobalOutlined, TrophyOutlined, CrownOutlined, UserOutlined } from '@ant-design/icons';
import { AdminRecords, RecordDrawer } from '@/components/AdminRecords';
import {
    STUDENT_ROLES,
    useUpdateUserRoleMutation,
    useAdminStatsQuery,
    useAdminUsersQuery,
    useAdminUserDetailQuery,
    useToggleUserStatusMutation,
    useDeleteAdminUserMutation,
} from '@/features/students';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { useUrlFilters } from '@/shared/hooks';

import { scoreColor, getRoleVisual } from '../utils/student.utils';
import { createStudentColumns } from '../configs/student.columns';

function StudentRoleEditor({ id, email, current }: { id: string; email: string; current: string }) {
    const [role, setRole] = useState<string>();
    const update = useUpdateUserRoleMutation();
    const save = async () => {
        if (!role || role === current || update.isPending) return;
        try {
            await update.mutateAsync({ id, payload: { roleName: role } });
            setRole(undefined);
            message.success('Đã cập nhật vai trò.');
        } catch {
            message.error('Không thể cập nhật vai trò. Vui lòng thử lại.');
        }
    };

    return <div className="mt-2">
        {role === undefined ?
            <Button type="link" size="small" style={{ paddingInline: 0 }} onClick={() => setRole(current)}>Đổi vai trò</Button> :
            <div className="flex flex-wrap items-center gap-2">
                <Select aria-label="Vai trò mới" value={role} onChange={setRole} disabled={update.isPending}
                    style={{ width: 178, maxWidth: '100%' }}
                    options={STUDENT_ROLES.map(value => ({ value, label: getRoleVisual(value).label }))} />
                <Button disabled={update.isPending} onClick={() => setRole(undefined)}>Hủy</Button>
                <Popconfirm title="Xác nhận đổi vai trò" placement="bottomRight" onConfirm={save}
                    description={<div className="max-w-64 [overflow-wrap:anywhere]">{email}<br />
                        {getRoleVisual(current).label} → {getRoleVisual(role).label}</div>}
                    okText="Xác nhận" cancelText="Hủy" disabled={current === role}>
                    <Button type="primary" disabled={current === role} loading={update.isPending}>Lưu</Button>
                </Popconfirm>
            </div>}
    </div>;
}

interface StudentUrlFilters {
    search: string;
    status: 'ALL' | 'ACTIVE' | 'LOCKED';
    page: number;
    pageSize: number;
}

const DEFAULT_STUDENT_FILTERS: StudentUrlFilters = {
    search: '',
    status: 'ALL',
    page: 1,
    pageSize: 10,
};

export const StudentManagementPage = () => {
    const {
        filters,
        getSearchInputValue,
        setFilter,
        setFilters,
        resetFilters,
    } = useUrlFilters<StudentUrlFilters>({
        defaultValues: DEFAULT_STUDENT_FILTERS,
        pageKey: 'page',
    });

    const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

    const queryParams = useMemo(() => ({
        pageNumber: filters.page,
        pageSize: filters.pageSize,
        searchTerm: filters.search.trim() || undefined,
        search: filters.search.trim() || undefined,
        isActive: filters.status === 'ALL' ? undefined : filters.status === 'ACTIVE',
    }), [filters]);


    const { data: stats, refetch: refreshStats, isError: statsFailed } = useAdminStatsQuery({
        refetchOnWindowFocus: false,
    });
    const { data: pagedData, isFetching, isLoading: isTableLoading, isError: isTableError, refetch: refetchUsers } = useAdminUsersQuery(queryParams, {
        refetchOnWindowFocus: false,
    });
    const { data: user, refetch: retryDetail, isLoading: isDetailLoading } = useAdminUserDetailQuery(
        selectedStudentId || '',
        !!selectedStudentId,
        {
            refetchOnWindowFocus: false,
        },
    );
    const toggleStatusMutation = useToggleUserStatusMutation();
    const deleteMutation = useDeleteAdminUserMutation();

    const handleToggleStatus = useCallback(async (id: string, currentStatus: boolean) => {
        try {
            await toggleStatusMutation.mutateAsync({ id, payload: { isLocked: currentStatus } });
            message.success('Đã cập nhật trạng thái học viên');
        } catch {
            message.error('Cập nhật thất bại');
        }
    }, [toggleStatusMutation]);

    const handleDeleteUser = useCallback((id: string, email: string) => {
        Modal.confirm({
            title: 'Xóa tài khoản học viên',
            content: `Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản ${email}? Hành động này không thể hoàn tác.`,
            okText: 'Xóa ngay',
            okType: 'danger',
            cancelText: 'Hủy',
            onOk: async () => {
                try {
                    await deleteMutation.mutateAsync(id);
                    message.success('Đã xóa tài khoản thành công');
                } catch {
                    message.error('Xóa tài khoản thất bại');
                }
            },
        });
    }, [deleteMutation]);

    const columns = useMemo(
        () =>
            createStudentColumns({
                onViewQuick: setSelectedStudentId,
                onToggleStatus: handleToggleStatus,
                onDelete: handleDeleteUser,
                isToggleUpdating: toggleStatusMutation.isPending,
            }),
        [
            toggleStatusMutation.isPending,
            handleToggleStatus,
            handleDeleteUser,
        ]
    );

    return <>
        <AdminRecords heading="Quản lý học viên" description="Theo dõi hoạt động học tập và quản lý truy cập."
            metrics={[
                { label: 'Tài khoản', value: stats?.totalUsers, icon: <TeamOutlined /> },
                { label: 'Đang mở', value: stats?.activeUsers, icon: <UnlockOutlined /> },
                { label: 'Trực tuyến', value: stats?.onlineUsers, icon: <GlobalOutlined /> },
                { label: 'Điểm TB', value: stats?.globalAverageScore?.toFixed(1), icon: <TrophyOutlined /> },
                { label: 'Premium', value: stats?.premiumUsers, icon: <CrownOutlined /> },
            ]}
            placeholder="Tìm theo tên, email hoặc số điện thoại" search={getSearchInputValue('search')}
            onSearch={value => setFilter('search', value)} status={filters.status}
            options={[{ value: 'ALL', label: 'Tất cả trạng thái' }, { value: 'ACTIVE', label: 'Đang mở' }, { value: 'LOCKED', label: 'Đã khóa' }]}
            onStatus={value => setFilter('status', value as StudentUrlFilters['status'])} onReset={resetFilters}
            loading={isTableLoading} refreshing={isFetching} failed={isTableError} statsFailed={statsFailed}
            onRefresh={() => { refetchUsers(); refreshStats(); }}
            rowKey="id" columns={columns} rows={pagedData?.items ?? []} total={pagedData?.totalCount ?? 0}
            entity="tài khoản" page={filters.page} pageSize={filters.pageSize} onPage={(page, pageSize) => setFilters({ page, pageSize })} />
        <RecordDrawer id={selectedStudentId} title="Hồ sơ học viên" icon={<UserOutlined />} loading={isDetailLoading}
            onClose={() => setSelectedStudentId(null)} onRetry={() => retryDetail()}>
            {user && <>
                <header className="flex items-start gap-4">
                    <Avatar size={60} src={user.avatarUrl} style={{ flexShrink: 0, background: '#1756c9' }}>
                        {(user.displayName || user.email).charAt(0).toUpperCase()}
                    </Avatar>
                    <div className="min-w-0"><h2>{user.displayName || 'Chưa đặt tên'}</h2>
                        <p className="mb-2 text-slate-600">{user.email}</p>
                        <Tag color="blue">{getRoleVisual(user.roleName).label}</Tag>
                        <Badge status={!user.isActive ? 'error' : user.isOnline ? 'success' : 'default'}
                            text={!user.isActive ? 'Đã khóa' : user.isOnline ? 'Trực tuyến' : 'Ngoại tuyến'} />
                        <StudentRoleEditor key={user.id + user.roleName} id={user.id} email={user.email} current={user.roleName} />
                    </div>
                </header>
                <dl className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
                    <div><dt>Bài thi đã làm</dt><dd className="text-xl">{user.totalExamsTaken}</dd></div>
                    <div><dt>Điểm trung bình</dt><dd className="text-xl">{user.averageScore > 0 ? user.averageScore.toFixed(1) + ' Band' : '—'}</dd></div>
                    <div><dt>Số điện thoại</dt><dd>{user.phone || '—'}</dd></div>
                    <div><dt>Ngày tham gia</dt><dd>{formatDateTimeToMinute(user.createdAt) || '—'}</dd></div>
                    <div><dt>Đăng nhập gần nhất</dt><dd>{formatDateTimeToMinute(user.lastLoginAt) || '—'}</dd></div>
                    <div><dt>Hoạt động gần nhất</dt><dd>{formatDateTimeToMinute(user.lastSeenAt) || '—'}</dd></div>
                </dl>
                <section><h3>Bài thi gần đây</h3>
                    {user.recentSessions?.length ? <ul className="divide-y divide-slate-200">
                        {user.recentSessions.map(session => <li key={session.sessionId} className="flex items-start justify-between gap-3 py-3">
                            <div><strong>{session.examTitle}</strong><p className="text-[13px] text-slate-600">{formatDateTimeToMinute(session.completedAt)}</p></div>
                            <Tag color={scoreColor(session.score)}>{session.score} Band</Tag>
                        </li>)}
                    </ul> : <p className="mt-2 text-slate-600">Chưa có bài thi gần đây.</p>}
                </section>
                {(user.department || user.position || user.notes) && <section className="border-t border-slate-200 pt-4">
                    <h3>Thông tin nội bộ</h3><p>{[user.position, user.department].filter(Boolean).join(' · ')}</p>
                    <p className="whitespace-pre-wrap text-slate-600">{user.notes}</p>
                </section>}
            </>}
        </RecordDrawer>
    </>;
};
