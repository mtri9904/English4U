import { matchRoutes, RouterProvider } from 'react-router-dom';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Analytics } from '@vercel/analytics/react';
import { AntdProvider } from './providers/AntdProvider';
import { QueryProvider } from './providers/QueryProvider';
import { appRouter } from './router';
import { SessionPresenceTracker } from '@/features/auth/components/SessionPresenceTracker';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ScrollProgressBar } from '@/components/ScrollProgressBar';

// Report route templates without session IDs, reset tokens or search terms.
function sanitizeMetric<T extends { url: string; type: string }>(event: T) {
    const url = new URL(event.url, window.location.origin);
    const matches = matchRoutes(appRouter.routes, url.pathname);
    const path = matches?.map(({ route }) => route.path).filter(Boolean).join('/').replace(/\/+/g, '/');
    const safeUrl = new URL(path || '/', url.origin);
    return {
        ...event,
        url: safeUrl.href,
        ...(event.type === 'vital' && { route: safeUrl.pathname }),
    };
}

export const App = () => {
    return (
        <QueryProvider>
            <AntdProvider>
                <ErrorBoundary>
                    <ScrollProgressBar />
                    <SessionPresenceTracker />
                    <RouterProvider router={appRouter} />
                    {import.meta.env.PROD && (
                        <>
                            <Analytics beforeSend={sanitizeMetric} />
                            <SpeedInsights beforeSend={sanitizeMetric} />
                        </>
                    )}
                </ErrorBoundary>
            </AntdProvider>
        </QueryProvider>
    );
};
