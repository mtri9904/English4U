import './admin-layout.css';
import { ResponsiveSidebar, useSidebar } from './ResponsiveSidebar';
import React, { useState, useEffect, useMemo } from 'react';
import { Layout, Segmented, Tooltip, Button, Dropdown, Avatar, MenuProps, message, Badge, Popover, Spin } from 'antd';
import {
    DashboardOutlined,
    DownOutlined,
    CloseOutlined,
    UserOutlined,
    FormOutlined,
    BellOutlined,
    PlaySquareOutlined,
    LogoutOutlined,
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    CheckCircleOutlined,
    ReloadOutlined,
    BugOutlined,
    TrophyOutlined,
    RobotOutlined,
    ArrowRightOutlined,
    WarningOutlined,
    HistoryOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useUserProfileQuery, studentService as userApi } from '@/features/students';
import { isTokenExpired } from '@/apis/axios.instance';
import { useQueryClient } from '@tanstack/react-query';
import {
    useClientNotificationStatsQuery,
    useClientNotificationsQuery,
    useUpdateClientNotificationReadMutation,
    useMarkAllClientNotificationsReadMutation,
    useBrowserNotification,
} from '@/features/notifications';
import { PdfGenerationProgressWidget } from '@/features/exams';
import { pdfGenerationJobStore } from '@/features/exams';
import { useRealtimeSync } from '@/features/realtime/hooks/useRealtimeSync';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';


const { Content } = Layout;

export const AdminLayout: React.FC = () => {
    const { collapsed, setCollapsed, isMobile } = useSidebar();
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { data: profile } = useUserProfileQuery();
    const queryClient = useQueryClient();
    const hasUserId = !!localStorage.getItem('userId');
    const hasToken = !!localStorage.getItem('token');
    const notificationQueryParams = useMemo(() => ({ pageNumber: 1, pageSize: 8 }), []);
    useRealtimeSync(hasToken);

    const {
        data: clientNotificationStats,
        isLoading: isNotificationStatsLoading,
        refetch: refetchStats,
    } = useClientNotificationStatsQuery({
        enabled: hasUserId,
    });
    const {
        data: clientNotificationsPaged,
        isError: notificationsFailed,
        isLoading: isNotificationsLoading,
        isFetching: isNotificationsFetching,
        refetch: refetchNotifications,
    } = useClientNotificationsQuery(notificationQueryParams, {
        enabled: hasUserId && isNotificationOpen,
    });
    const updateNotificationReadMutation = useUpdateClientNotificationReadMutation();
    const markAllNotificationsReadMutation = useMarkAllClientNotificationsReadMutation();
    const notificationItems = clientNotificationsPaged?.items ?? [];

    const {
        permission: browserPermission,
        isRinging: isBellRinging,
        requestPermission: handleRequestBrowserPermission,
        stopRinging,
    } = useBrowserNotification({
        unreadCount: clientNotificationStats?.unread,
        latestNotification: notificationItems[0] ?? null,
        onNotificationClick: () => setIsNotificationOpen(true),
    });

    useEffect(() => {
        if (isNotificationOpen) {
            stopRinging();
        }
    }, [isNotificationOpen, stopRinging]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token || isTokenExpired()) {
            // Token missing or expired -> clear session and redirect
            localStorage.removeItem('token');
            localStorage.removeItem('userId');
            pdfGenerationJobStore.clear();
            message.warning('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!');
            navigate('/admin/login', { replace: true });
        }
    }, [navigate]);




    const handleLogout = async () => {
        try {
            await userApi.markOffline();
        } catch {
            // Ignore offline update errors on logout flow.
        }
        pdfGenerationJobStore.clear();
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('userId');
        queryClient.clear();
        navigate('/admin/login');
    };

    const handleUpdateNotificationRead = async (id: string, isRead: boolean) => {
        try {
            await updateNotificationReadMutation.mutateAsync({ id, isRead });
        } catch {
            message.error('Không thể cập nhật trạng thái thông báo.');
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsReadMutation.mutateAsync();
        } catch {
            message.error('Không thể cập nhật trạng thái thông báo.');
        }
    };

    const refreshInbox = () => {
        void refetchNotifications();
        void refetchStats();
    };
    const [onlyUnread, setOnlyUnread] = useState(false);
    const visibleItems = onlyUnread ? notificationItems.filter(item => !item.isRead) : notificationItems;
    const unread = clientNotificationStats?.unread ?? 0;
    const notificationPopoverContent = (
        <section className="cms-inbox" aria-label="Thông báo gần đây">
            <div className="inbox-heading">
                <h2>Thông báo</h2>
                {unread > 0 && <span>{unread} chưa đọc</span>}
                <Button type="text" aria-label="Tải lại thông báo" icon={<ReloadOutlined spin={isNotificationsFetching} />}
                    onClick={refreshInbox} />
            </div>
            <div className="inbox-filter">
                <Segmented aria-label="Lọc thông báo gần đây" value={onlyUnread ? 'unread' : 'all'}
                    options={[{ label: 'Tất cả', value: 'all' }, { label: 'Chưa đọc', value: 'unread' }]}
                    onChange={value => setOnlyUnread(value === 'unread')} />
                <small>{notificationQueryParams.pageSize} tin gần nhất</small>
            </div>
            <div className="inbox-items" key={String(onlyUnread)}>
                {isNotificationsLoading || isNotificationStatsLoading ? <div className="inbox-state"><Spin /></div>
                    : notificationsFailed ? <div className="inbox-state" role="alert">
                        Không tải được thông báo.
                        <Button onClick={refreshInbox}>Thử lại</Button>
                    </div>
                    : !visibleItems.length ? <div className="inbox-state">
                        <BellOutlined /><strong>{onlyUnread ? 'Không có tin chưa đọc trong nhóm này' : 'Chưa có thông báo'}</strong>
                    </div> : visibleItems.map(item => (
                        <button type="button" key={item.id} data-unread={!item.isRead}
                            onClick={() => {
                                if (!item.isRead) void handleUpdateNotificationRead(item.id, true);
                                setIsNotificationOpen(false);
                                navigate('/admin/notifications');
                            }}>
                            <span className="inbox-icon">{item.isRead ? <CheckCircleOutlined /> : <BellOutlined />}</span>
                            <span>
                                <strong>{item.title}</strong>
                                {item.message && <span className="inbox-copy">{item.message}</span>}
                                <small>{!item.isRead && 'Chưa đọc · '}{formatDateTimeToMinute(item.createdAt)}</small>
                            </span>
                        </button>
                    ))}
            </div>
            {browserPermission === 'default' && <div className="inbox-permission">
                <span>Bật thông báo trình duyệt</span>
                <Button size="small" onClick={handleRequestBrowserPermission}>Bật ngay</Button>
            </div>}
            {browserPermission === 'granted' && <div className="inbox-permission">
                <span><CheckCircleOutlined /> Đã bật thông báo trình duyệt</span>
            </div>}
            {browserPermission === 'denied' && <div className="inbox-permission">
                <span><WarningOutlined /> Trình duyệt đang chặn thông báo. Bạn có thể bật lại trong quyền của trang web.</span>
            </div>}
            <div className="inbox-footer">
                <Button type="text" icon={<CheckCircleOutlined />} loading={markAllNotificationsReadMutation.isPending}
                    disabled={!unread && !notificationItems.some(item => !item.isRead)} onClick={handleMarkAllRead}>Đọc tất cả</Button>
                <Link to="/admin/notifications" onClick={() => setIsNotificationOpen(false)}>Xem tất cả <ArrowRightOutlined /></Link>
            </div>
        </section>
    );

    const userMenu: MenuProps = {
        items: [
            {
                key: 'profile',
                icon: <UserOutlined />,
                label: 'Tài khoản',
                onClick: () => navigate('/admin/profile')
            },
            {
                type: 'divider',
            },
            {
                key: 'logout',
                icon: <LogoutOutlined />,
                label: 'Đăng xuất',
                danger: true,
                onClick: handleLogout
            }
        ]
    };

    const compact = !isMobile && collapsed;
    const groups = [
        { label: 'Quản lý', items: [
            { path: '/admin/dashboard', icon: DashboardOutlined, label: 'Tổng quan' },
            { path: '/admin/users', icon: UserOutlined, label: 'Học viên' },
            { path: '/admin/exams', icon: FormOutlined, label: 'Bài thi và kiểm tra' },
            { path: '/admin/attempts', icon: PlaySquareOutlined, label: 'Lượt thi' },
            { path: '/admin/leaderboard', icon: TrophyOutlined, label: 'Xếp hạng và thi đua' },
        ] },
        { label: 'Tương tác', items: [
            { path: '/admin/notifications', icon: BellOutlined, label: 'Thông báo hệ thống' },
            { path: '/admin/feedbacks', icon: BugOutlined, label: 'Phản hồi và báo lỗi' },
        ] },
        { label: 'Hệ thống', items: [
            { path: '/admin/ai-settings', icon: RobotOutlined, label: 'Cấu hình AI và hạn mức' },
            { path: '/admin/activity-logs', icon: HistoryOutlined, label: 'Nhật ký hoạt động' },
        ] },
    ];
    const items = groups.flatMap(group => group.items);
    const path = location.pathname === '/admin/gamification' ? '/admin/leaderboard' : location.pathname;
    const current = items
        .find(item => path === item.path || path.startsWith(item.path + '/'));
    const section = groups.find(group => group.items.some(item => item.path === current?.path))?.label;
    const closeMobile = () => { if (isMobile) setCollapsed(true); };
    const renderItem = ({ path, icon: Icon, label }: (typeof items)[number]) => (
        <Tooltip title={compact ? label : null} placement="right" key={path}>
            <Link to={path} aria-label={label} aria-current={current?.path === path ? 'page' : undefined}
                onClick={event => {
                    closeMobile();
                    if (location.pathname === path && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
                        event.preventDefault();
                        void queryClient.invalidateQueries();
                    }
                }}>
                <Icon />{!compact && label}
            </Link>
        </Tooltip>
    );

    return (
        <Layout hasSider className="admin-shell">
            <ResponsiveSidebar isMobile={isMobile} collapsed={collapsed} setCollapsed={setCollapsed} collapsedWidth={76}>
                <div className={'admin-nav' + (compact ? ' compact' : '')}>
                    <div className="admin-brand">
                        <Link to="/admin/dashboard" aria-label="English4U Admin" onClick={closeMobile}>
                            <img src="/logo/Logo.png" width={34} height={34} alt="" />
                            {!compact && <strong>English<span>4U</span></strong>}
                        </Link>
                        {isMobile && <Button type="text" aria-label="Đóng menu" icon={<CloseOutlined />} onClick={closeMobile} />}
                    </div>
                    <nav aria-label="Điều hướng quản trị">
                        {groups.map(group => (
                            <div key={group.label} className="admin-group">
                                {!compact && <h2>{group.label}</h2>}
                                {group.items.map(renderItem)}
                            </div>
                        ))}
                    </nav>
                </div>
            </ResponsiveSidebar>
            <Layout className="admin-main" style={{ marginLeft: isMobile ? 0 : collapsed ? 76 : 260 }}>
                <header className="admin-bar">
                    <Button type="text" size="large" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                        aria-expanded={!collapsed} aria-label={collapsed ? 'Mở menu' : 'Thu gọn menu'}
                        onClick={() => setCollapsed(!collapsed)} />
                    {section && !path.startsWith('/admin/profile') && <span className="admin-section">{section}</span>}
                    <strong>{path.startsWith('/admin/profile') ? 'Tài khoản' : current?.label ?? 'Tổng quan'}</strong>
                    <div className="admin-controls">
                        <Popover
                            trigger="click"
                            placement={isMobile ? 'bottom' : 'bottomRight'}
                            open={isNotificationOpen}
                            onOpenChange={setIsNotificationOpen}
                            styles={{ body: { padding: 0, borderRadius: 16, overflow: 'hidden' } }}
                            arrow={false}
                            content={notificationPopoverContent}
                        >
                            <button type="button" className="admin-bell" aria-expanded={isNotificationOpen}
                                aria-label={'Thông báo, ' + unread + ' chưa đọc'}>
                                <Badge count={unread} size="small" offset={[2, -1]} className={isBellRinging ? 'bell-badge-pulse' : ''}>
                                    <BellOutlined className={isBellRinging ? 'bell-ringing-active' : ''} />
                                </Badge>
                            </button>
                        </Popover>
                        <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
                            <button type="button" className="admin-user" aria-label="Menu tài khoản">
                                <Avatar size={36} src={profile?.avatarUrl} style={{ backgroundColor: '#1756c9' }}>
                                    {profile?.displayName?.charAt(0)?.toUpperCase() || 'A'}
                                </Avatar>
                                {!isMobile && <><strong>{profile?.displayName || 'Quản trị viên'}</strong><DownOutlined /></>}
                            </button>
                        </Dropdown>
                    </div>
                </header>
                <Content style={{
                    margin: isMobile ? 12 : 24,
                    minHeight: 280,
                    minWidth: 0,
                }}>
                    <Outlet />
                </Content>
                <PdfGenerationProgressWidget />
            </Layout>
        </Layout>
    );
};
