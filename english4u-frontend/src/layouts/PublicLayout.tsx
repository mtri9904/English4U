import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LandingHeader } from '@/features/home/components/LandingHeader';
import { LandingFooter } from '@/features/home/components/LandingFooter';
import { ROUTE_PATHS } from '@/constants/route-paths';

export const PublicLayout: React.FC = () => {
    const { pathname } = useLocation();
    const isNewsRoute = pathname === ROUTE_PATHS.NEWS || pathname.startsWith(`${ROUTE_PATHS.NEWS}/`);

    // Always scroll back to top when switching public tabs/pages
    useEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <div className="font-sans antialiased text-slate-900 min-h-screen flex flex-col selection:bg-blue-500/30 bg-[#f8fafc]">
            <LandingHeader />
            <main className="flex-1" style={isNewsRoute ? { paddingTop: 84 } : undefined}>
                <Outlet />
            </main>
            <LandingFooter />
        </div>
    );
};
