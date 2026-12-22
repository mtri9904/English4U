import { useState, type ReactNode } from 'react';
import { Drawer, Grid, Layout } from 'antd';

export function useSidebar() {
    const screens = Grid.useBreakpoint();
    const isMobile = screens.md === undefined ? window.innerWidth < 768 : !screens.md;
    const [desktopCollapsed, setDesktopCollapsed] = useState(false);
    const [mobileClosed, setMobileClosed] = useState(true);
    return {
        isMobile,
        collapsed: isMobile ? mobileClosed : desktopCollapsed,
        setCollapsed: isMobile ? setMobileClosed : setDesktopCollapsed,
    };
}

type SidebarProps = ReturnType<typeof useSidebar> & {
    children: ReactNode;
    collapsedWidth: number;
    scrollable?: boolean;
};

export function ResponsiveSidebar({ isMobile, collapsed, setCollapsed, collapsedWidth, scrollable, children }: SidebarProps) {
    if (isMobile) {
        return (
            <Drawer placement="left" width={260} open={!collapsed} onClose={() => setCollapsed(true)}
                aria-label="Điều hướng" closable={false} styles={{ body: { padding: 0 } }}>
                {children}
            </Drawer>
        );
    }

    return (
        <Layout.Sider trigger={null} collapsible collapsed={collapsed} width={260}
            collapsedWidth={collapsedWidth} theme="light"
            style={{
                borderRight: '1px solid #f0f0f0', height: '100vh', position: 'fixed',
                left: 0, top: 0, bottom: 0, zIndex: 1001, background: '#fff',
                overflow: scrollable ? 'auto' : 'visible',
            }}>
            {children}
        </Layout.Sider>
    );
}
