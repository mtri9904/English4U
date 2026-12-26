import { LevelProgress, useLevelUp } from '@/features/gamification/LevelProgress';
import { ResponsiveSidebar, useSidebar } from './ResponsiveSidebar';
import { LoadMore, nextPage } from '@/components/LoadMore';
import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useState, useEffect } from 'react';
import { Layout, Tooltip, Avatar, Dropdown, Badge, Button, theme, Popover, Spin } from 'antd';
import type { MenuProps } from 'antd';
import {
    HomeOutlined,
    BugOutlined,
    DownOutlined,
    CloseOutlined,
    FireFilled,
    ReadOutlined,
    BookOutlined,
    BellOutlined,
    UserOutlined,
    LogoutOutlined,
    MenuFoldOutlined,
    MenuUnfoldOutlined,
    CheckCircleOutlined,
    ReloadOutlined,
    RiseOutlined,
    ThunderboltOutlined,
    AudioOutlined,
    CustomerServiceOutlined,
    GlobalOutlined,
    TrophyOutlined,
    MailOutlined,
    ClockCircleOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useUserProfileQuery, studentService as userApi } from '@/features/students';
import { isTokenExpired } from '@/apis/axios.instance';
import { useQueryClient } from '@tanstack/react-query';
import {
    useClientNotificationStatsQuery,
    notificationService,
    useMarkAllClientNotificationsReadMutation,
    useUpdateClientNotificationReadMutation,
    useBrowserNotification,
} from '@/features/notifications';
import { getStreakDisplayMeta } from '@/features/gamification';
import { useRealtimeSync } from '@/features/realtime/hooks/useRealtimeSync';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { FeedbackDrawer } from '@/features/feedbacks';

import './client-layout.css';
import './notification-inbox.css';

const { Content } = Layout;

const navigation = [
    { label: 'Học tập', items: [
        { path: '/app', icon: HomeOutlined, label: 'Trang chủ' },
        { path: '/app/practice', icon: ReadOutlined, label: 'Luyện thi' },
        { path: '/app/my-exams', icon: BookOutlined, label: 'Bài thi của tôi' },
    ] },
    { label: 'Tự luyện', items: [
        { path: '/app/conversation', icon: AudioOutlined, label: 'Hội thoại với James' },
        { path: '/app/dictation', icon: CustomerServiceOutlined, label: 'Chép chính tả' },
        { path: '/app/flashcards', icon: ThunderboltOutlined, label: 'Flashcard từ vựng' },
        { path: '/app/news', icon: GlobalOutlined, label: 'Tin tức thế giới' },
    ] },
    { label: 'Thành tích', items: [
        { path: '/app/progress', icon: RiseOutlined, label: 'Tiến trình học' },
        { path: '/app/leaderboard', icon: TrophyOutlined, label: 'Bảng xếp hạng' },
    ] },
];

export const ClientLayout: React.FC = () => {
    const { collapsed, setCollapsed, isMobile } = useSidebar();
    const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const [isFeedbackDrawerOpen, setIsFeedbackDrawerOpen] = useState(false);
    const hasUserId = !!localStorage.getItem('userId');
    const hasToken = !!localStorage.getItem('token');
    const navigate = useNavigate();
    const location = useLocation();
    const { data: profile } = useUserProfileQuery();
    const queryClient = useQueryClient();
    const { token: { colorBgContainer, borderRadiusLG } } = theme.useToken();

    const isExamRunner = /^\/app\/sessions\/[^/]+\/(reading|listening|writing)$/i.test(location.pathname);
    useRealtimeSync(hasToken);

    const {
        data: clientNotificationStats,
        isLoading: isNotificationStatsLoading,
    } = useClientNotificationStatsQuery({
        enabled: hasUserId,
    });
    const inbox = useInfiniteQuery({
        queryKey: ['client', 'notifications', 'infinite', localStorage.getItem('userId')],
        initialPageParam: 1,
        queryFn: ({ pageParam }) => notificationService.getMyNotifications({ pageNumber: pageParam, pageSize: 8 }),
        getNextPageParam: nextPage,
        enabled: hasUserId && isNotificationOpen,
    });
    const { isLoading: isNotificationsLoading, isFetching: isNotificationsFetching, refetch: refetchNotifications } = inbox;
    const updateNotificationReadMutation = useUpdateClientNotificationReadMutation();
    const markAllNotificationsReadMutation = useMarkAllClientNotificationsReadMutation();
    const notificationItems = Array.from(new Map(inbox.data?.pages.flatMap(p => p.items.map(item => [item.id, item] as const))).values());
    useLevelUp(profile);
    const level = profile?.gamification.nextLevelExperience ? profile.gamification : null;
    const streakCount = profile?.gamification.dailyStreakCount ?? 0;
    const streakMeta = getStreakDisplayMeta(streakCount);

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
        const handleOpenFeedback = () => setIsFeedbackDrawerOpen(true);
        window.addEventListener('english4u:open-feedback', handleOpenFeedback);
        return () => window.removeEventListener('english4u:open-feedback', handleOpenFeedback);
    }, []);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token || isTokenExpired()) {
            // Token missing or expired -> clear session and redirect
            localStorage.removeItem('token');
            localStorage.removeItem('userId');
            navigate('/login', { replace: true });
        }
    }, [navigate]);

    const handleLogout = async () => {
        try {
            await userApi.markOffline();
        } catch {
            // Ignore offline update errors on logout flow.
        }
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('userId');
        queryClient.clear();
        navigate('/login');
    };

    const handleUpdateNotificationRead = async (id: string, isRead: boolean) => {
        try {
            await updateNotificationReadMutation.mutateAsync({ id, isRead });
        } catch {
            // Silent fail: keep panel responsive even if server is temporarily unavailable.
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await markAllNotificationsReadMutation.mutateAsync();
        } catch {
            // Silent fail: keep panel responsive even if server is temporarily unavailable.
        }
    };

    const unread = clientNotificationStats?.unread ?? notificationItems.filter(item => !item.isRead).length;
    const notificationPopoverContent = (
        <section className="notification-inbox" aria-label="Thông báo của bạn">
            <div className="inbox-heading">
                <h2>Thông báo</h2>
                {unread > 0 && <span>{unread} chưa đọc</span>}
                <Button type="text" aria-label="Tải lại thông báo" icon={<ReloadOutlined spin={inbox.isRefetching} />}
                    disabled={isNotificationsFetching} onClick={() => refetchNotifications()} />
            </div>
            <div className="inbox-filter">
                <small>{inbox.data ? `${inbox.data.pages[0].totalCount} thông báo` : ''}</small>
                <Button type="link" size="small" icon={<CheckCircleOutlined />}
                    loading={markAllNotificationsReadMutation.isPending} disabled={!unread} onClick={handleMarkAllRead}>
                    Đánh dấu đã đọc tất cả
                </Button>
            </div>
            <div className="inbox-items">
                {isNotificationsLoading || isNotificationStatsLoading ? <div className="inbox-state"><Spin /></div>
                    : inbox.isError && !inbox.data ? <div className="inbox-state" role="alert">
                        Không tải được thông báo.
                        <Button onClick={() => refetchNotifications()}>Thử lại</Button>
                    </div>
                    : !notificationItems.length ? <div className="inbox-state"><MailOutlined />Chưa có thông báo</div>
                    : notificationItems.map(item => (
                        <button key={item.id} type="button" data-unread={!item.isRead}
                            onClick={() => { if (!item.isRead) void handleUpdateNotificationRead(item.id, true); }}>
                            <span className="inbox-icon">{item.isRead ? <CheckCircleOutlined /> : <MailOutlined />}</span>
                            <span className="min-w-0 flex-1">
                                <span className={item.isRead ? 'font-medium' : 'font-bold text-blue-950'}>{item.title}</span>
                                {item.message && <span className="mt-1 block whitespace-pre-wrap text-[13px] leading-5 text-slate-600">{item.message}</span>}
                                <small><ClockCircleOutlined className="mr-1" />{formatDateTimeToMinute(item.createdAt)}</small>
                            </span>
                            {!item.isRead && <span className="mt-2 size-2 shrink-0 rounded-full bg-blue-600">
                                <span className="sr-only">Chưa đọc</span>
                            </span>}
                        </button>
                    ))}
                <LoadMore query={inbox} auto={isNotificationOpen} />
            </div>
            {browserPermission === 'default' && <div className="inbox-permission">
                <span><BellOutlined className="mr-1" /> Nhận thông báo trên trình duyệt</span>
                <Button type="primary" size="small" onClick={handleRequestBrowserPermission}>Bật ngay</Button>
            </div>}
            {browserPermission === 'granted' && <div className="inbox-permission">
                <span><CheckCircleOutlined className="mr-1 text-emerald-700" /> Đã bật thông báo trên trình duyệt</span>
            </div>}
            {browserPermission === 'denied' && <div className="inbox-permission">
                <span><WarningOutlined className="mr-1 text-amber-700" /> Trình duyệt đang chặn thông báo. Bạn có thể bật lại trong phần quyền của trang web.</span>
            </div>}
        </section>
    );

    const userMenuItems: MenuProps['items'] = [
        {
            key: 'profile',
            icon: <UserOutlined />,
            label: 'Hồ sơ cá nhân',
            onClick: () => navigate('/app/profile')
        },
        { type: 'divider' },
        {
            key: 'logout',
            icon: <LogoutOutlined />,
            label: 'Đăng xuất',
            danger: true,
            onClick: handleLogout
        }
    ];

    const compact = collapsed && !isMobile;
    const home = location.pathname.replace(/\/$/, '') === '/app';
    const fullPage = home || /^\/app\/(progress|leaderboard|conversation|dictation|flashcards|profile)\/?$/.test(location.pathname);
    const session = location.pathname.startsWith('/app/sessions/');
    const current = navigation.flatMap(group => group.items).find(({ path }) =>
        location.pathname === path || (path !== '/app' && location.pathname.startsWith(path + '/')) ||
        (path === '/app/flashcards' && location.pathname.startsWith('/flashcards')) ||
        (session && path === '/app/my-exams')
    );
    const title = home ? 'Trang chủ' : current?.label ?? 'Hồ sơ cá nhân';
    const toggleLabel = collapsed ? 'Mở điều hướng' : 'Thu gọn điều hướng';

    return (
        <Layout className="learner-shell">
            <ResponsiveSidebar isMobile={isMobile} collapsed={collapsed} setCollapsed={setCollapsed} collapsedWidth={72}>
                <div className={compact ? 'learner-nav compact' : 'learner-nav'}>
                    <div className="learner-brand">
                        <Link to="/app" aria-label="English4U – Trang chủ" onClick={() => { if (isMobile) setCollapsed(true); }}>
                            <img src="/logo/Logo.png" width="36" height="36" alt="" />
                            {!compact && <span>English<b>4U</b></span>}
                        </Link>
                        {isMobile && <Button type="text" aria-label="Đóng điều hướng" icon={<CloseOutlined />} onClick={() => setCollapsed(true)} />}
                    </div>
                    <nav aria-label="Điều hướng học viên">
                        {navigation.map(group => (
                            <div className="learner-group" key={group.label}>
                                {!compact && <p>{group.label}</p>}
                                {group.items.map(({ path, label, icon: Icon }) => (
                                    <Tooltip key={path} placement="right" title={compact ? label : null}>
                                        <Link to={path} aria-label={label}
                                            aria-current={current?.path === path || (home && path === '/app') ? 'page' : undefined}
                                            onClick={() => {
                                                if (isMobile) setCollapsed(true);
                                                if (location.pathname === path) void queryClient.invalidateQueries();
                                            }}>
                                            <Icon />{!compact && label}
                                        </Link>
                                    </Tooltip>
                                ))}
                            </div>
                        ))}
                    </nav>
                    {level && !compact && <Link to="/app/leaderboard" style={{ margin: '0 14px', padding: '12px 14px',
                        borderRadius: 12, background: '#f0f6ff' }} onClick={() => { if (isMobile) setCollapsed(true); }}>
                        <LevelProgress stats={level} />
                    </Link>}
                    <Tooltip placement="right" title={compact ? streakMeta.title : streakMeta.description}>
                        <Link className="learner-streak" to="/app/progress" aria-label={streakMeta.title}
                            onClick={() => { if (isMobile) setCollapsed(true); }}>
                            <FireFilled />
                            {!compact && <span>Chuỗi học {streakCount} ngày
                                <small>Kỷ lục {profile?.gamification.longestStreakCount ?? 0} ngày</small>
                            </span>}
                        </Link>
                    </Tooltip>
                </div>
            </ResponsiveSidebar>
            <Layout className="learner-workspace" style={{ marginLeft: isMobile ? 0 : collapsed ? 72 : 260 }}>
                <header className={'learner-toolbar' + (session ? ' session' : '')}>
                    <button type="button" aria-label={toggleLabel} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>
                        {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                    </button>
                    {!session && <strong>{title}</strong>}
                    <div id="client-page-header-slot" />
                    <button type="button" className="learner-report" aria-label="Báo lỗi" onClick={() => setIsFeedbackDrawerOpen(true)}>
                        <BugOutlined /><span>Báo lỗi</span>
                    </button>
                    <Popover trigger="click" placement={isMobile ? 'bottom' : 'bottomRight'} open={isNotificationOpen}
                        arrow={false} styles={{ body: { padding: 0, borderRadius: 16, overflow: 'hidden' } }}
                        onOpenChange={setIsNotificationOpen} content={notificationPopoverContent}>
                        <button type="button" aria-expanded={isNotificationOpen}
                            className="!rounded-xl border border-slate-200 bg-slate-50 aria-expanded:!border-blue-300 aria-expanded:!bg-blue-50"
                            aria-label={`Thông báo, ${clientNotificationStats?.unread ?? 0} chưa đọc`}>
                            <Badge count={clientNotificationStats?.unread ?? 0} size="small"
                                className={isBellRinging ? 'bell-badge-pulse' : ''}>
                                <BellOutlined className={isBellRinging ? 'bell-ringing-active' : ''} />
                            </Badge>
                        </button>
                    </Popover>
                    <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
                        <button className="learner-account" type="button" aria-label={level ? 'Tài khoản, cấp ' + level.currentLevel : 'Tài khoản'}>
                            <Avatar size={34} src={profile?.avatarUrl} style={{ background: '#1756c9' }}>
                                {profile?.displayName?.charAt(0)?.toUpperCase() || 'U'}
                            </Avatar>
                            {level && <span style={{ background: '#e6f0ff', color: '#134fbe', fontSize: 12,
                                fontWeight: 700, padding: '3px 7px', lineHeight: '18px', borderRadius: 8, whiteSpace: 'nowrap' }}>
                                Cấp {level.currentLevel}
                            </span>}
                            <strong>{profile?.displayName || 'Học viên'}</strong>
                            <DownOutlined />
                        </button>
                    </Dropdown>
                </header>
                <Content className={fullPage ? 'learner-home' : undefined} style={fullPage ? undefined : {
                    margin: isExamRunner ? 0 : isMobile ? 8 : 24,
                    padding: isExamRunner ? 0 : isMobile ? 8 : 24,
                    minHeight: 280,
                    background: colorBgContainer,
                    borderRadius: isExamRunner ? 0 : borderRadiusLG,
                }}>
                    <Outlet />
                </Content>
            </Layout>
            <FeedbackDrawer
                open={isFeedbackDrawerOpen}
                onClose={() => setIsFeedbackDrawerOpen(false)}
            />
        </Layout>
    );
};
