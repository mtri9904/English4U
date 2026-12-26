import { useMemo, useState } from 'react';
import '@/layouts/admin-interactions.css';
import { Button, Modal, Form, Empty, Skeleton, message, Avatar } from 'antd';
import { AdminBanner } from '@/components/AdminRecords';
import { PlusOutlined } from '@ant-design/icons';
import { useUrlFilters } from '@/shared/hooks';

import { AppPagination } from '@/components/AppPagination';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { PageErrorState } from '@/components';
import {
    useAdminNotificationStatsQuery,
    useAdminNotificationsQuery,
    useBroadcastNotificationMutation,
    useDeleteNotificationMutation,
    useUpdateNotificationMutation,
    type NotificationListItemDto,
} from '@/features/notifications';
import { useInfiniteQuery } from '@tanstack/react-query';
import { nextPage, LoadMore } from '@/components/LoadMore';
import { studentService } from '@/features/students/services/student.service';
import { type UserOverviewDto } from '@/features/students';
import {
    DEFAULT_FORM,
    type RoleFilter,
    type ReadFilter,
    type EditorMode,
    type NotificationFormValues,
} from '../constants/notification.constants';
import { resolveRole } from '../utils/notification.utils';
import { NotificationDetailDrawer } from '../components/NotificationDetailDrawer';
import { NotificationEditorDrawer } from '../components/NotificationEditorDrawer';
import { NotificationStatsRow } from '../components/NotificationStatsRow';
import { NotificationFilterBar } from '../components/NotificationFilterBar';
import { NotificationListItemCard } from '../components/NotificationListItemCard';

interface NotificationUrlFilters {
    search: string;
    role: RoleFilter;
    read: ReadFilter;
    page: number;
    pageSize: number;
}

const DEFAULT_NOTIFICATION_FILTERS: NotificationUrlFilters = {
    search: '',
    role: 'ALL',
    read: 'ALL',
    page: 1,
    pageSize: 10,
};

export const NotificationManagementPage = () => {
    const {
        filters,
        getSearchInputValue,
        setFilter,
        resetFilters,
        setFilters,
    } = useUrlFilters<NotificationUrlFilters>({
        defaultValues: DEFAULT_NOTIFICATION_FILTERS,
        pageKey: 'page',
    });

    const [selected, setSelected] = useState<NotificationListItemDto | null>(null);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editorMode, setEditorMode] = useState<EditorMode>('create');
    const [editing, setEditing] = useState<NotificationListItemDto | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [form] = Form.useForm<NotificationFormValues>();

    const [userSearchTerm, setUserSearchTerm] = useState('');
    const search = userSearchTerm.trim();
    const recipients = useInfiniteQuery({
        queryKey: ['admin', 'users', 'recipients', search],
        initialPageParam: 1,
        queryFn: ({ pageParam }) => studentService.getAdminUsers({
            pageNumber: pageParam, pageSize: 50, searchTerm: search || undefined, isActive: true,
        }),
        getNextPageParam: nextPage,
        enabled: editorOpen && editorMode === 'create',
    });
    const users = useMemo(() => Array.from(new Map(recipients.data?.pages.flatMap(
        page => page.items.map(user => [user.id, user] as const)
    )).values()), [recipients.data]);

    const [selectedUsers, setSelectedUsers] = useState<UserOverviewDto[]>([]);

    const handleUsersChange = (values: string[]) => {
        const newSelected = [...selectedUsers];
        values.forEach((val) => {
            if (!newSelected.some((u) => u.id === val)) {
                const userObj = users.find((u) => u.id === val);
                if (userObj) {
                    newSelected.push(userObj);
                }
            }
        });
        const filtered = newSelected.filter((u) => values.includes(u.id));
        setSelectedUsers(filtered);
        form.setFieldsValue({ targetUserIds: values });
    };

    const userOptions = useMemo(() => {
        return users.map((u) => ({
            label: (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 0' }}>
                    <Avatar src={u.avatarUrl || undefined} size="small" style={{ backgroundColor: '#0ea5e9', flexShrink: 0 }}>
                        {(u.displayName || u.email).charAt(0).toUpperCase()}
                    </Avatar>
                    <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
                        <span style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.85rem' }}>
                            {u.displayName || 'Chưa đặt tên'}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            {u.roleName || 'Học viên'} • {u.email}
                        </span>
                    </div>
                </div>
            ),
            value: u.id,
            searchValue: `${u.displayName || ''} ${u.email || ''} ${u.roleName || ''}`,
        }));
    }, [users]);

    const queryParams = useMemo(
        () => ({
            pageNumber: filters.page,
            pageSize: filters.pageSize,
            searchTerm: filters.search.trim() || undefined,
            search: filters.search.trim() || undefined,
            role: filters.role === 'ALL' ? undefined : filters.role,
            isRead: filters.read === 'ALL' ? undefined : filters.read === 'read',
        }),
        [filters.page, filters.pageSize, filters.search, filters.role, filters.read],
    );

    const {
        data: paged,
        isLoading,
        isError,
        isFetching,
        refetch,
    } = useAdminNotificationsQuery(queryParams, {
        refetchOnWindowFocus: true,
    });

    const { data: stats, isLoading: isStatsLoading, refetch: refetchStats } = useAdminNotificationStatsQuery({
        refetchOnWindowFocus: true,
    });

    const broadcastMutation = useBroadcastNotificationMutation();
    const updateMutation = useUpdateNotificationMutation();
    const deleteMutation = useDeleteNotificationMutation();

    const notifications = paged?.items ?? [];
    const totalCount = paged?.totalCount ?? 0;
    const isSaving = broadcastMutation.isPending || updateMutation.isPending;

    const openCreate = () => {
        setUserSearchTerm('');
        setEditorMode('create');
        setEditing(null);
        setSelectedUsers([]);
        form.setFieldsValue(DEFAULT_FORM);
        setEditorOpen(true);
    };

    const openEdit = (item: NotificationListItemDto) => {
        setEditorMode('edit');
        setEditing(item);
        setSelectedUsers([]);
        form.setFieldsValue({
            title: item.title,
            message: item.message ?? '',
            targetType: 'role',
            targetRole: resolveRole(item.userRole),
            targetUserIds: [],
        });
        setEditorOpen(true);
    };

    const closeEditor = () => {
        if (isSaving) return;
        setEditorOpen(false);
        setEditing(null);
        setSelectedUsers([]);
        form.resetFields();
    };

    const handleSubmit = async () => {
        try {
            const v = await form.validateFields();
            const title = v.title.trim();
            const msg = v.message?.trim() || undefined;
            if (!title) {
                message.error('Vui lòng nhập tiêu đề.');
                return;
            }

            if (editorMode === 'create') {
                const payload: any = { title, message: msg };
                if (v.targetType === 'users') {
                    payload.userIds = v.targetUserIds;
                } else {
                    payload.targetRole = v.targetRole;
                }
                const res = await broadcastMutation.mutateAsync(payload);
                message.success(`Đã gửi cho ${res.createdCount ?? 0} tài khoản.`);
            } else if (editing) {
                const res = await updateMutation.mutateAsync({ id: editing.id, payload: { title, message: msg } });
                message.success(`Đã cập nhật ${res.updatedCount ?? 0} thông báo.`);
                if (selected?.id === editing.id) {
                    setSelected((prev) => (prev ? { ...prev, title, message: msg ?? null } : prev));
                }
            }
            closeEditor();
        } catch (err) {
            if (typeof err === 'object' && err !== null && 'errorFields' in err) return;
            message.error(editorMode === 'create' ? 'Gửi thông báo thất bại.' : 'Cập nhật thất bại.');
        }
    };

    const handleDelete = (item: NotificationListItemDto) => {
        Modal.confirm({
            title: 'Xóa thông báo này?',
            content: 'Toàn bộ bản ghi thuộc cùng lần gửi sẽ bị xóa vĩnh viễn.',
            okText: 'Xóa ngay',
            cancelText: 'Hủy',
            centered: true,
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    setDeletingId(item.id);
                    const res = await deleteMutation.mutateAsync(item.id);
                    message.success(`Đã xóa ${res.deletedCount ?? 0} thông báo.`);
                    if (selected?.id === item.id) setSelected(null);
                } catch {
                    message.error('Xóa thất bại.');
                } finally {
                    setDeletingId(null);
                }
            },
        });
    };



    return (
        <div className="interaction-page">
            <section className="overflow-hidden rounded-2xl border border-[#dfe7f2] bg-white">
                <AdminBanner variant="notifications" heading="Thông báo hệ thống"
                    description="Gửi thông báo và theo dõi trạng thái đọc của từng người nhận."
                    refreshing={isFetching} onRefresh={() => { void refetch(); void refetchStats(); }} />
                <NotificationStatsRow stats={stats} isStatsLoading={isStatsLoading} active={filters.read}
                    onChange={read => setFilter('read', read)} />
            </section>
            <section className="interaction-panel">
                <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
                    <h2 className="text-lg font-bold tracking-tight" aria-live="polite">
                        {isLoading || isError ? 'Thông báo đã gửi' : totalCount.toLocaleString('vi-VN') + ' thông báo'}
                    </h2>
                    <Button type="primary" size="large" icon={<PlusOutlined />} onClick={openCreate}>Tạo thông báo</Button>
                </div>
                <NotificationFilterBar search={getSearchInputValue('search')} roleFilter={filters.role}
                    onSearchChange={value => setFilter('search', value)}
                    onRoleChange={value => setFilter('role', value)} onReset={resetFilters} />
                {isLoading ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {[...Array(4)].map((_, i) => (
                            <div key={i} style={{ background: '#fff', borderRadius: 16, padding: 20, border: '1px solid #f1f5f9' }}>
                                <Skeleton active avatar paragraph={{ rows: 2 }} />
                            </div>
                        ))}
                    </div>
                ) : isError ? (
                    <PageErrorState
                        title="Không thể tải danh sách thông báo"
                        subTitle="Đã có sự cố khi kết nối đến máy chủ. Vui lòng bấm thử lại."
                        status="warning"
                        onRetry={() => refetch()}
                    />
                ) : notifications.length === 0 ? (
                    <div style={{ background: '#fff', borderRadius: 20, border: '1px solid #f1f5f9', padding: '48px 0' }}>
                        <Empty
                            description="Không có thông báo nào khớp bộ lọc"
                            image={APP_EMPTY_IMAGE}
                            imageStyle={{ height: 96 }}
                        />
                    </div>
                ) : (
                    <div>
                        <div className="notice-labels" aria-hidden="true">
                            <span>Nội dung</span><span>Người nhận</span><span>Trạng thái</span><span>Thao tác</span>
                        </div>
                            {notifications.map((item) => (
                                <NotificationListItemCard
                                    key={item.id}
                                    item={item}
                                    isDeleting={deletingId === item.id && deleteMutation.isPending}
                                    onView={() => setSelected(item)}
                                    onEdit={() => openEdit(item)}
                                    onDelete={() => handleDelete(item)}
                                />
                            ))}
                    </div>
                )}

                {totalCount > 0 && (
                    <AppPagination
                        current={filters.page}
                        pageSize={filters.pageSize}
                        total={totalCount}
                        onChange={(p, s) => setFilters({ page: p, pageSize: s })}
                        entityLabel="thông báo"
                        variant="admin"
                    />
                )}
            </section>

            {/* View Detail Drawer */}
            <NotificationDetailDrawer
                selected={selected}
                onClose={() => setSelected(null)}
                onEdit={(item) => openEdit(item)}
            />

            {/* Create & Edit Drawer */}
            <NotificationEditorDrawer
                open={editorOpen}
                editorMode={editorMode}
                editing={editing}
                isSaving={isSaving}
                form={form}
                userOptions={userOptions}
                isUsersLoading={recipients.isFetching}
                onLoadUsers={() => {
                    if (recipients.hasNextPage && !recipients.isFetching && !recipients.isFetchNextPageError)
                        void recipients.fetchNextPage({ cancelRefetch: false });
                }}
                usersFooter={recipients.isError && !recipients.data
                    ? <Button block onClick={() => recipients.refetch()}>Thử tải lại</Button>
                    : <LoadMore query={recipients} auto={false} />}
                selectedUsers={selectedUsers}
                onSearchUsers={setUserSearchTerm}
                onUsersChange={handleUsersChange}
                onSubmit={handleSubmit}
                onClose={closeEditor}
            />

        </div>
    );
};
