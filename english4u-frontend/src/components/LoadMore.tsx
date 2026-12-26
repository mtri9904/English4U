import { useCallback, useEffect, useRef } from 'react';
import { Button, Spin } from 'antd';

export function nextPage(last: { pageNumber: number; pageSize: number; totalCount: number; items: unknown[] }) {
    return last.items.length && last.pageNumber * last.pageSize < last.totalCount ? last.pageNumber + 1 : undefined;
}

type MoreQuery = {
    hasNextPage: boolean;
    isFetching: boolean;
    isFetchNextPageError: boolean;
    fetchNextPage: (options: { cancelRefetch: boolean }) => Promise<unknown>;
};

type LoadMoreProps =
    | { query: MoreQuery; auto?: boolean; label?: string }
    | { onLoad: () => Promise<void>; hasMore: boolean; loading: boolean; failed: boolean;
        auto: boolean; loadingText: string; errorText: string; rootMargin?: string };

export function LoadMore(props: LoadMoreProps) {
    const ref = useRef<HTMLSpanElement>(null);
    const fetchNext = 'query' in props ? props.query.fetchNextPage : undefined;
    const loadPage = useCallback(() => fetchNext?.({ cancelRefetch: false }), [fetchNext]);
    const { auto = true } = props;
    const { hasMore, loading, failed, onLoad: load, rootMargin } = 'query' in props
        ? {
            hasMore: props.query.hasNextPage,
            loading: props.query.isFetching,
            failed: props.query.isFetchNextPageError,
            onLoad: loadPage,
            rootMargin: '0px',
        }
        : props;

    useEffect(() => {
        if (!auto || !ref.current || !hasMore || loading || failed ||
            typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) void load();
        }, { rootMargin });
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [auto, hasMore, loading, failed, load, rootMargin]);

    if (!hasMore) return null;
    if ('query' in props) {
        return <span ref={ref} className="block w-full">
            <Button block type={props.label ? 'default' : 'link'} loading={loading} onClick={() => void load()}>
                {failed ? 'Tải thêm thất bại. Thử lại' : props.label ?? 'Tải thêm'}
            </Button>
        </span>;
    }

    return <span ref={ref} role="status" className="min-h-px min-w-px">
        {loading && <><Spin size="small" /> {props.loadingText}</>}
        {failed && <>{props.errorText} <Button type="link" onClick={props.onLoad}>Thử lại</Button></>}
        {!loading && !failed && typeof IntersectionObserver === 'undefined' &&
            <Button type="link" onClick={props.onLoad}>Tải thêm</Button>}
    </span>;
}
