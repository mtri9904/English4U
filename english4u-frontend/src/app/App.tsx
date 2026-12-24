import { matchRoutes, RouterProvider } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { AntdProvider } from './providers/AntdProvider';
import { QueryProvider } from './providers/QueryProvider';
import { appRouter } from './router';
import { SessionPresenceTracker } from '@/features/auth/components/SessionPresenceTracker';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ScrollProgressBar } from '@/components/ScrollProgressBar';

export const App = () => {
    return (
        <QueryProvider>
            <AntdProvider>
                <ErrorBoundary>
                    <ScrollProgressBar />
                    <SessionPresenceTracker />
                    <RouterProvider router={appRouter} />
                    {import.meta.env.PROD && (
                        <Analytics beforeSend={event => {
                            // Report route templates without session IDs, reset tokens or search terms.
                            const url = new URL(event.url, window.location.origin);
                            const matches = matchRoutes(appRouter.routes, url.pathname);
                            const path = matches?.map(({ route }) => route.path)
                                .filter(Boolean).join('/').replace(/\/+/g, '/');
                            return { ...event, url: new URL(path || '/', url.origin).href };
                        }} />
                    )}
                </ErrorBoundary>
            </AntdProvider>
        </QueryProvider>
    );
};
