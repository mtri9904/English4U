import { LevelProgress, useLevelUp } from '@/features/gamification/LevelProgress';
import { ResponsiveSidebar, useSidebar } from './ResponsiveSidebar';
import React, { useState, useEffect, useMemo } from 'react';
import { Layout, Tooltip, Avatar, Dropdown, Badge, Button, theme, Popover, Divider, Empty, Spin } from 'antd';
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
    LockOutlined,
    WarningOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useUserProfileQuery, studentService as userApi } from '@/features/students';
import { isTokenExpired } from '@/apis/axios.instance';
import { useQueryClient } from '@tanstack/react-query';
import {
    useClientNotificationStatsQuery,
    useClientNotificationsQuery,
    useMarkAllClientNotificationsReadMutation,
    useUpdateClientNotificationReadMutation,
    useBrowserNotification,
} from '@/features/notifications';
import { getStreakDisplayMeta } from '@/features/gamification';
import { useRealtimeSync } from '@/features/realtime/hooks/useRealtimeSync';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { FeedbackDrawer } from '@/features/feedbacks';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';

import './client-layout.css';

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
    const notificationQueryParams = useMemo(() => ({ pageNumber: 1, pageSize: 8 }), []);
    const isExamRunner = /^\/app\/sessions\/[^/]+\/(reading|listening|writing)$/i.test(location.pathname);
    useRealtimeSync(hasToken);

    const {
        data: clientNotificationStats,
        isLoading: isNotificationStatsLoading,
    } = useClientNotificationStatsQuery({
        enabled: hasUserId,
    });
    const {
        data: clientNotificationsPaged,
        isLoading: isNotificationsLoading,
        isFetching: isNotificationsFetching,
        refetch: refetchNotifications,
    } = useClientNotificationsQuery(notificationQueryParams, {
        enabled: hasUserId && isNotificationOpen,
    });
    const updateNotificationReadMutation = useUpdateClientNotificationReadMutation();
    const markAllNotificationsReadMutation = useMarkAllClientNotificationsReadMutation();
    const notificationItems = clientNotificationsPaged?.items ?? [];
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

    const notificationPopoverContent = (
        <div style={{ width: 360, maxWidth: 'calc(100vw - 56px)', maxHeight: '75dvh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>Thông báo</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Button
                        type="text"
                        size="small"
                        aria-label="Tải lại thông báo"
                        icon={<ReloadOutlined spin={isNotificationsFetching} />}
                        onClick={() => refetchNotifications()}
                    />
                    <Button
                        type="text"
                        size="small"
                        icon={<CheckCircleOutlined />}
                        loading={markAllNotificationsReadMutation.isPending}
                        onClick={handleMarkAllRead}
                    >
                        Đọc tất cả
                    </Button>
                </div>
            </div>

            {browserPermission === 'default' && (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '8px 10px',
                        background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
                        borderRadius: 8,
                        border: '1px solid #bfdbfe',
                        marginTop: 8,
                        marginBottom: 4,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#1e40af' }}>
                        <BellOutlined />
                        <span style={{ fontWeight: 600 }}>Bật thông báo trên máy tính</span>
                    </div>
                    <Button
                        type="primary"
                        size="small"
                        onClick={handleRequestBrowserPermission}
                        style={{ fontSize: '0.75rem', height: 26, borderRadius: 6, background: '#2563eb' }}
                    >
                        Bật ngay
                    </Button>
                </div>
            )}

            {browserPermission === 'granted' && (
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 6px',
                        fontSize: '0.72rem',
                        color: '#059669',
                        marginTop: 4,
                        marginBottom: 2,
                    }}
                >
                    <CheckCircleOutlined style={{ color: '#059669' }} />
                    <span>Đã bật thông báo trên trình duyệt</span>
                </div>
            )}

            {browserPermission === 'denied' && (
                <div
                    style={{
                        padding: '6px 10px',
                        fontSize: '0.72rem',
                        color: '#b45309',
                        background: '#fffbeb',
                        borderRadius: 6,
                        border: '1px solid #fef3c7',
                        marginTop: 4,
                        marginBottom: 4,
                        lineHeight: 1.35,
                    }}
                >
                    <WarningOutlined style={{ color: '#f59e0b', marginRight: 4 }} />
                    Thông báo trên trình duyệt đang bị chặn. Bấm vào icon ổ khóa <LockOutlined /> trên thanh địa chỉ để cho phép lại.
                </div>
            )}

            <Divider style={{ margin: '10px 0' }} />

            {isNotificationsLoading || isNotificationStatsLoading ? (
                <div style={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
                    <Spin size="small" />
                </div>
            ) : notificationItems.length === 0 ? (
                <Empty description="Chưa có thông báo" image={APP_EMPTY_IMAGE} imageStyle={{ height: 64 }} />
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                    {notificationItems.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => handleUpdateNotificationRead(item.id, true)}
                            style={{
                                border: '1px solid #e2e8f0',
                                borderLeft: `3px solid ${item.isRead ? '#94a3b8' : '#2563eb'}`,
                                background: item.isRead ? '#ffffff' : '#f8fbff',
                                borderRadius: 10,
                                padding: '10px 10px 8px',
                                textAlign: 'left',
                                cursor: 'pointer',
                                width: '100%',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.85rem' }}>{item.title}</div>
                                {!item.isRead && <Badge color="#2563eb" />}
                            </div>
                            <div style={{ color: '#475569', fontSize: '0.78rem', marginTop: 4, lineHeight: 1.35 }}>
                                {item.message || 'Không có nội dung chi tiết.'}
                            </div>
                            <div style={{ marginTop: 6, color: '#94a3b8', fontSize: '0.72rem' }}>
                                {formatDateTimeToMinute(item.createdAt) || 'N/A'}
                            </div>
                        </button>
                    ))}
                </div>
            )}
        </div>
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
                        onOpenChange={setIsNotificationOpen} content={notificationPopoverContent}>
                        <button type="button" aria-label={`Thông báo, ${clientNotificationStats?.unread ?? 0} chưa đọc`}>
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
