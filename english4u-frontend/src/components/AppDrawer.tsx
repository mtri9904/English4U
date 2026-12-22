import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Drawer, Flex, type DrawerProps } from 'antd';

export interface AppDrawerProps extends DrawerProps {
    /** Fixed controls below the header, e.g. tabs or filters. */
    toolbar?: ReactNode;
    /** Reset only the scrollable area when switching views. */
    viewKey?: string | number;
}

export function AppDrawer({
    toolbar,
    viewKey,
    children,
    footer,
    styles,
    width,
    size,
    placement = 'right',
    ...props
}: AppDrawerProps) {
    const body = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        body.current?.scrollTo(0, 0);
    }, [viewKey]);

    const horizontal = placement === 'right' || placement === 'left';
    const padding = 'clamp(16px, 4vw, 24px)';

    return (
        <Drawer
            placement={placement}
            width={width ?? (horizontal && !size ? 560 : undefined)}
            size={size}
            closable={{ placement: 'end', 'aria-label': 'Đóng' }}
            push={{ distance: 48 }}
            {...props}
            styles={{
                ...styles,
                wrapper: { maxWidth: '100vw', maxHeight: '100dvh', ...styles?.wrapper },
                header: { padding: `18px ${padding}`, ...styles?.header },
                body: { minHeight: 0, padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
                footer: { padding: `14px ${padding} max(14px, env(safe-area-inset-bottom))`, ...styles?.footer },
            }}
            footer={footer != null && <Flex wrap justify="end" align="center" gap={12}>{footer}</Flex>}
        >
            {toolbar}
            <div ref={body} style={{
                flex: '1 1 0%', minHeight: 0, overflow: 'auto', overscrollBehavior: 'contain',
                padding, ...styles?.body,
            }}>
                {children}
            </div>
        </Drawer>
    );
}
