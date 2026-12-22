import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { LandingHeader } from '@/features/home/components/LandingHeader';
import { LandingFooter } from '@/features/home/components/LandingFooter';
import '@/features/home/pages/public.css';

export const PublicLayout: React.FC = () => {
    const { pathname } = useLocation();

    // Always scroll back to top when switching public tabs/pages
    useEffect(() => {
        const target = document.getElementById(window.location.hash.slice(1));
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
    }, [pathname]);

    return (
        <div className="font-sans antialiased text-slate-900 min-h-screen flex flex-col selection:bg-blue-500/30 bg-[#f8fafc]">
            <LandingHeader />
            <main className={pathname === "/" ? "flex-1" : "flex-1 e4-public"}>
                <Outlet />
            </main>
            <LandingFooter />
        </div>
    );
};
