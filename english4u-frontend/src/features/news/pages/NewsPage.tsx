import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from 'react';
import { Input, Button, Empty, Skeleton, Spin } from 'antd';
import { SearchOutlined, ArrowUpOutlined } from '@ant-design/icons';
import './news.css';
import type { NewsCategory, NewsItem } from '../types/news.types';
import { fetchNewsFromBackend, NEWS_CATEGORIES } from '../services/news.service';
import { NewsCard } from '../components/NewsCard';
import { NewsHeroBanner } from '../components/NewsHeroBanner';
import { NewsDetailDrawer } from '../components/NewsDetailDrawer';
import { PageErrorState } from '@/components';

const PAGE_SIZE = 10;

interface CategoryCacheEntry {
    items: NewsItem[];
    hasMore: boolean;
    page: number;
}

export const NewsPage: React.FC = () => {
    const [selectedCategory, setSelectedCategory] = useState<NewsCategory>('all');
    const [searchKeyword, setSearchKeyword] = useState<string>('');
    const [debouncedKeyword, setDebouncedKeyword] = useState<string>('');
    const [articles, setArticles] = useState<NewsItem[]>([]);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [hasMore, setHasMore] = useState<boolean>(true);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
    const [isError, setIsError] = useState<boolean>(false);
    const [selectedArticle, setSelectedArticle] = useState<NewsItem | null>(null);
    const [isReaderOpen, setIsReaderOpen] = useState<boolean>(false);

    // In-memory cache per category/keyword to keep UI smooth while revalidating from API
    const categoryCacheRef = useRef<Map<string, CategoryCacheEntry>>(new Map());
    const requestSeqRef = useRef<number>(0);
    const endRef = useRef<HTMLDivElement>(null);
    const busyRef = useRef(false);
    const [loadMoreFailed, setLoadMoreFailed] = useState(false);
    const filterRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const filter = filterRef.current;
        const active = filter?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
        if (!filter || !active) return;

        const alignIndicator = () => {
            // Categories can wrap onto multiple rows.
            filter.style.setProperty('--filter-x', `${active.offsetLeft}px`);
            filter.style.setProperty('--filter-y', `${active.offsetTop + active.offsetHeight}px`);
            filter.style.setProperty('--filter-width', `${active.offsetWidth}px`);
        };
        alignIndicator();
        const observer = new ResizeObserver(alignIndicator);
        observer.observe(filter);
        filter.querySelectorAll('button').forEach(button => observer.observe(button));
        return () => observer.disconnect();
    }, [selectedCategory]);

    // Debounce search input to avoid redundant API queries while typing
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedKeyword(searchKeyword);
        }, 400);
        return () => clearTimeout(timer);
    }, [searchKeyword]);

    const loadInitialNews = useCallback(async (category: NewsCategory, search: string) => {
        const cacheKey = `${category}:${search.trim().toLowerCase()}`;
        const cached = categoryCacheRef.current.get(cacheKey);
        const currentSeq = ++requestSeqRef.current;
        busyRef.current = true;
        setIsLoadingMore(false);
        setLoadMoreFailed(false);

        // If category is already in memory, show it first to avoid empty screen / layout shifts
        if (cached) {
            setArticles(cached.items);
            setHasMore(false);
            setCurrentPage(cached.page);
            setIsLoading(false);
        } else {
            setIsLoading(true);
            setArticles([]);
        }

        setIsError(false);

        try {
            // ALWAYS call backend API for fresh data on every tab switch
            const newsData = await fetchNewsFromBackend(category, 1, PAGE_SIZE, search);

            // Ignore response if user has already switched to another tab
            if (currentSeq !== requestSeqRef.current) {
                return;
            }

            const items = newsData.items || [];
            const hasMoreItems = items.length === PAGE_SIZE && newsData.total > PAGE_SIZE;

            setArticles(items);
            setHasMore(hasMoreItems);
            setCurrentPage(1);

            categoryCacheRef.current.set(cacheKey, {
                items,
                hasMore: hasMoreItems,
                page: 1,
            });
        } catch {
            if (currentSeq !== requestSeqRef.current) {
                return;
            }
            if (cached) {
                setHasMore(cached.hasMore);
            } else {
                setArticles([]);
                setHasMore(false);
                setIsError(true);
            }
        } finally {
            if (currentSeq === requestSeqRef.current) {
                busyRef.current = false;
                setIsLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        loadInitialNews(selectedCategory, debouncedKeyword);
    }, [selectedCategory, debouncedKeyword, loadInitialNews]);

    const handleLoadMore = useCallback(async () => {
        if (busyRef.current || !hasMore || isReaderOpen || searchKeyword !== debouncedKeyword) return;
        busyRef.current = true;
        setIsLoadingMore(true);
        setLoadMoreFailed(false);
        const seq = requestSeqRef.current;
        const nextPage = currentPage + 1;

        try {
            const { items, total } = await fetchNewsFromBackend(selectedCategory, nextPage, PAGE_SIZE, debouncedKeyword);
            if (seq !== requestSeqRef.current) return;

            const byId = new Map(articles.map(item => [item.id, item]));
            for (const item of items) {
                if (!byId.has(item.id)) byId.set(item.id, item);
            }
            const combined = Array.from(byId.values());
            const more = items.length === PAGE_SIZE && nextPage * PAGE_SIZE < total && combined.length > articles.length;
            setArticles(combined);
            setHasMore(more);
            setCurrentPage(nextPage);
            categoryCacheRef.current.set(selectedCategory + ':' + debouncedKeyword.trim().toLowerCase(), {
                items: combined, hasMore: more, page: nextPage,
            });
        } catch {
            if (seq === requestSeqRef.current) setLoadMoreFailed(true);
        } finally {
            if (seq === requestSeqRef.current) {
                busyRef.current = false;
                setIsLoadingMore(false);
            }
        }
    }, [articles, currentPage, debouncedKeyword, hasMore, isReaderOpen, searchKeyword, selectedCategory]);

    useEffect(() => {
        const end = endRef.current;
        if (!end || isLoading || isLoadingMore || loadMoreFailed || !hasMore || isReaderOpen) return;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) void handleLoadMore();
        }, { rootMargin: '0px 0px 160px 0px' });
        observer.observe(end);
        return () => observer.disconnect();
    }, [handleLoadMore, hasMore, isLoading, isLoadingMore, isReaderOpen, loadMoreFailed]);

    const handleSelectArticle = (article: NewsItem) => {
        setSelectedArticle(article);
        setIsReaderOpen(true);
    };

    const isSearching = Boolean(debouncedKeyword.trim());
    const heroArticle = !isSearching && articles.length > 0 ? articles[0] : null;
    const gridArticles = !isSearching ? articles.slice(1) : articles;


    return (
        <div className="container-app e4-news">
            <header>
                <div>
                    <h1>Đọc báo <span>tiếng Anh</span></h1>
                    <p>Luyện đọc và nghe từng đoạn với tin tức từ The Guardian.</p>
                </div>
                <Input allowClear size="large" prefix={<SearchOutlined />}
                    aria-label="Tìm bài báo" placeholder="Tìm bài báo bằng tiếng Anh"
                    value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} />
            </header>
            <div ref={filterRef} role="group" aria-label="Chuyên mục" className="news-filter">
                {NEWS_CATEGORIES.map(({ key, icon, label }) => (
                    <button key={key} aria-pressed={key === selectedCategory}
                        onClick={() => key === selectedCategory
                            ? loadInitialNews(key, debouncedKeyword)
                            : setSelectedCategory(key)}>
                        {icon} {label.split(' & ')[0].replace('Tất cả tin tức', 'Tất cả')}
                    </button>
                ))}
            </div>
            {isLoading ? (
                <div className="news-loading"><Skeleton active paragraph={{ rows: 6 }} /></div>
            ) : isError ? (
                <PageErrorState title="Không thể tải tin tức" subTitle="Vui lòng thử lại."
                    onRetry={() => loadInitialNews(selectedCategory, debouncedKeyword)} />
            ) : articles.length === 0 ? (
                <Empty description="Không tìm thấy bài viết phù hợp">
                    <Button onClick={() => { setSearchKeyword(''); setSelectedCategory('all') }}>
                        Xem tất cả tin tức
                    </Button>
                </Empty>
            ) : (
                <>
                    {heroArticle && <NewsHeroBanner item={heroArticle} onSelect={handleSelectArticle} />}
                    {gridArticles.length > 0 && (
                        <section>
                            <h2>{isSearching ? 'Kết quả cho “' + debouncedKeyword.trim() + '”' : 'Bài viết mới'}</h2>
                            <div className="news-list">
                                {gridArticles.map(item => <NewsCard key={item.id} item={item} onSelect={handleSelectArticle} />)}
                            </div>
                        </section>
                    )}
                    <div ref={endRef} className="news-actions">
                        <span role="status" className="empty:hidden">
                            {isLoadingMore && <><Spin size="small" /> Đang tải thêm bài viết…</>}
                            {loadMoreFailed && <>Không tải được bài tiếp theo. <Button type="link" onClick={handleLoadMore}>Thử lại</Button></>}
                        </span>
                        <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                            Đầu trang <ArrowUpOutlined />
                        </button>
                    </div>
                </>
            )}
            <NewsDetailDrawer
                key={selectedArticle?.id}
                item={selectedArticle}
                open={isReaderOpen}
                onClose={() => setIsReaderOpen(false)}
                afterClose={() => setSelectedArticle(null)}
            />
        </div>
    );
};
