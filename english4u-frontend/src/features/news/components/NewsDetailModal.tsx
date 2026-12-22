import { hasSession } from '@/apis/axios.instance';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Modal, Spin, message } from 'antd';
import { ClockCircleOutlined } from '@ant-design/icons';
import type { NewsItem } from '../types/news.types';
import {
    NEWS_CATEGORIES,
    fetchArticleDetail,
    translateParagraph,
} from '../services/news.service';
import { FlashcardQuickAddModal } from '@/features/exam-taking/components/flashcard/FlashcardQuickAddModal';
import { useNewsSpeech, useNewsWordLookup, useNewsFlashcardQuickAdd } from '../hooks';
import {
    NewsDetailHeader,
    NewsSpeechControlBar,
    NewsParagraphItem,
    NewsWordLookupPopover,
    NewsDetailFooter,
    NewsModalStyles,
} from './modal';

export interface NewsDetailModalProps {
    item: NewsItem | null;
    open: boolean;
    onClose: () => void;
}

export const NewsDetailModal: React.FC<NewsDetailModalProps> = ({ item, open, onClose }) => {
    const [fullArticle, setFullArticle] = useState<NewsItem | null>(null);
    const [isLoadingFull, setIsLoadingFull] = useState<boolean>(false);
    const [fontSizeLevel, setFontSizeLevel] = useState<'normal' | 'large' | 'xlarge'>('normal');

    // Paragraph translation states
    const [translatedParagraphs, setTranslatedParagraphs] = useState<Record<number, string>>({});
    const [translatingParagraphs, setTranslatingParagraphs] = useState<Record<number, boolean>>({});
    const [openedParagraphs, setOpenedParagraphs] = useState<Record<number, boolean>>({});

    const displayItem = fullArticle || item;
    const categoryMeta =
        displayItem ? NEWS_CATEGORIES.find((c) => c.key === displayItem.category) || NEWS_CATEGORIES[0] : NEWS_CATEGORIES[0];

    // 1. Text-to-Speech Hook
    const {
        isSpeaking,
        isPaused,
        speechRate,
        setSpeechRate,
        playSpeech,
        handleToggleSpeech,
        handleStopSpeech,
    } = useNewsSpeech({ open, displayItem });

    // 2. Word Lookup Popover Hook (Free Dictionary API + AI)
    const {
        activeWordLookup,
        lookupPopoverRef,
        handleParagraphClick,
        closeWordLookup,
    } = useNewsWordLookup(open);

    // 3. Flashcard Quick Add Hook (AI enrich & Deck sync)
    const {
        decks,
        isLoadingDecks,
        deckOptions,
        flashcardModalOpen,
        fcWord,
        setFcWord,
        fcContext,
        fcAiLoading,
        fcEnrichedResult,
        setFcEnrichedResult,
        fcCurrentImageIndex,
        fcIsChangingImage,
        fcSelectedDeckId,
        setFcSelectedDeckId,
        fcIsSaving,
        fcNewDeckTitle,
        setFcNewDeckTitle,
        fcIsCreatingDeck,
        handleOpenFlashcardModal,
        handleCloseFlashcardModal,
        handleAiAnalyze,
        handleCycleNextImage,
        handleQuickCreateDeck,
        handleSaveCard,
    } = useNewsFlashcardQuickAdd();

    const pendingTranslations = useRef(new Map<number, AbortController>());
    useEffect(() => {
        const pending = pendingTranslations.current;
        setTranslatedParagraphs({});
        setTranslatingParagraphs({});
        setOpenedParagraphs({});
        return () => {
            pending.forEach(controller => controller.abort());
            pending.clear();
        };
    }, [open, displayItem]);

    // Fetch full article detail if needed
    useEffect(() => {
        let active = true;
        if (open && item) {
            setFullArticle(item);
            setIsLoadingFull(false);

            if (!item.bodyHtml || item.bodyHtml.length < 300) {
                setIsLoadingFull(true);
                fetchArticleDetail(item.id)
                    .then((detail) => {
                        if (active && detail) {
                            setFullArticle(detail);
                        }
                    })
                    .finally(() => {
                        if (active) setIsLoadingFull(false);
                    });
            }
        }
        return () => { active = false; };
    }, [open, item]);

    // Parse HTML content into structured segments (paragraphs, figures, etc.)
    const articleBlocks = useMemo(() => {
        if (!displayItem) return [];
        const raw = displayItem.bodyHtml || `<p>${displayItem.description}</p>`;
        const doc = new DOMParser().parseFromString(raw, 'text/html');

        // Ensure all hyperlinks inside the article open safely in a new tab
        doc.querySelectorAll('a').forEach((anchor) => {
            anchor.setAttribute('target', '_blank');
            anchor.setAttribute('rel', 'noopener noreferrer');
        });

        const parsed: Array<{
            id: number;
            tagName: string;
            isParagraph: boolean;
            isBlockquote?: boolean;
            isTimestamp?: boolean;
            html: string;
            text: string;
        }> = [];

        let pIndex = 0;
        let blockIndex = 1000;

        const isTimestampText = (text: string) => {
            const cleaned = text.trim();
            if (!cleaned || cleaned.length > 50) return false;
            return (
                /^(?:(?:updated|published|posted)\s+at\s+)?\d{1,2}[:.]\d{2}\s*(?:am|pm)?(?:\s+[a-z]{2,5})?$/i.test(cleaned) ||
                /^(?:(?:updated|published|posted)\s+at\s+)?\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}/i.test(cleaned)
            );
        };

        const processNode = (node: Node) => {
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            const el = node as HTMLElement;
            const tag = el.tagName.toUpperCase();
            const text = el.textContent?.trim() || '';

            // 1. Headings (H1 - H6)
            if (/^H[1-6]$/.test(tag)) {
                if (text) {
                    blockIndex++;
                    parsed.push({
                        id: blockIndex,
                        tagName: tag,
                        isParagraph: false,
                        html: el.outerHTML,
                        text,
                    });
                }
                return;
            }

            // 2. Media Figures
            if (tag === 'FIGURE') {
                if (el.querySelector('img, picture, svg, video, iframe')) {
                    blockIndex++;
                    parsed.push({
                        id: blockIndex,
                        tagName: 'FIGURE',
                        isParagraph: false,
                        html: el.outerHTML,
                        text,
                    });
                    return;
                }
            }

            // 3. Blockquotes
            if (tag === 'BLOCKQUOTE') {
                if (text) {
                    pIndex++;
                    parsed.push({
                        id: pIndex,
                        tagName: 'BLOCKQUOTE',
                        isParagraph: true,
                        isBlockquote: true,
                        html: el.innerHTML,
                        text,
                    });
                }
                return;
            }

            // 4. Paragraphs
            if (tag === 'P') {
                if (!text) return;

                if (isTimestampText(text) || el.classList.contains('block-time') || el.querySelector('time')) {
                    blockIndex++;
                    parsed.push({
                        id: blockIndex,
                        tagName: 'TIME',
                        isParagraph: false,
                        isTimestamp: true,
                        html: el.innerHTML,
                        text,
                    });
                    return;
                }

                pIndex++;
                parsed.push({
                    id: pIndex,
                    tagName: 'P',
                    isParagraph: true,
                    html: el.innerHTML,
                    text,
                });
                return;
            }

            // 5. Container elements (DIV, SECTION, ARTICLE, ASIDE, MAIN, UL, OL, LI, etc.)
            const hasBlockChildren = Array.from(el.children).some((child) =>
                /^(P|H[1-6]|FIGURE|BLOCKQUOTE|DIV|SECTION|ARTICLE|ASIDE|UL|OL|LI)$/i.test(child.tagName)
            );

            if (hasBlockChildren) {
                Array.from(el.childNodes).forEach(processNode);
                return;
            }

            // Standalone element without block children
            if (text) {
                if (isTimestampText(text) || tag === 'TIME' || el.classList.contains('block-time')) {
                    blockIndex++;
                    parsed.push({
                        id: blockIndex,
                        tagName: 'TIME',
                        isParagraph: false,
                        isTimestamp: true,
                        html: el.innerHTML,
                        text,
                    });
                } else if (text.length > 20) {
                    pIndex++;
                    parsed.push({
                        id: pIndex,
                        tagName: 'P',
                        isParagraph: true,
                        html: el.innerHTML,
                        text,
                    });
                } else if (el.innerHTML.trim()) {
                    blockIndex++;
                    parsed.push({
                        id: blockIndex,
                        tagName: tag,
                        isParagraph: false,
                        html: el.outerHTML,
                        text,
                    });
                }
            }
        };

        Array.from(doc.body.childNodes).forEach(processNode);

        if (parsed.length === 0 && displayItem.description) {
            parsed.push({
                id: 1,
                tagName: 'P',
                isParagraph: true,
                html: displayItem.description,
                text: displayItem.description,
            });
        }

        return parsed;
    }, [displayItem]);

    // Handle toggle translate single paragraph
    const handleToggleTranslateParagraph = useCallback(
        async (pId: number, text: string) => {
            if (openedParagraphs[pId]) {
                setOpenedParagraphs((prev) => ({ ...prev, [pId]: false }));
                return;
            }

            if (!displayItem || pendingTranslations.current.has(pId)) return;
            if (!hasSession()) {
                message.info('Vui lòng đăng nhập để dịch đoạn văn.');
                return;
            }

            const controller = new AbortController();
            pendingTranslations.current.set(pId, controller);
            setTranslatingParagraphs(prev => ({ ...prev, [pId]: true }));
            try {
                const result = await translateParagraph(text, displayItem.id, pId, controller.signal);
                if (controller.signal.aborted) return;
                if (result.status === 'pending') {
                    message.info('Đoạn này vẫn đang chờ dịch. Bạn có thể xem lại sau.');
                } else if (result.status === 'stale') {
                    message.info('Vui lòng tải lại bài báo để xem nội dung mới nhất.');
                } else if (result.status === 'failed' || !result.translatedText) {
                    message.error('Không thể dịch đoạn này.');
                } else {
                    setTranslatedParagraphs(prev => ({ ...prev, [pId]: result.translatedText }));
                    setOpenedParagraphs(prev => ({ ...prev, [pId]: true }));
                }
            } catch {
                if (!controller.signal.aborted) message.error('Không thể dịch đoạn văn này. Vui lòng thử lại.');
            } finally {
                if (pendingTranslations.current.get(pId) === controller) {
                    pendingTranslations.current.delete(pId);
                    setTranslatingParagraphs(prev => ({ ...prev, [pId]: false }));
                }
            }
        },
        [displayItem, openedParagraphs]
    );

    const handleCopySummary = useCallback(() => {
        if (!displayItem) return;
        const text = `${displayItem.title}\n\n${displayItem.description}\n\nNguồn: The Guardian (${displayItem.link})`;
        navigator.clipboard.writeText(text);
        message.success('Đã sao chép nội dung bài viết!');
    }, [displayItem]);

    const handleOpenFlashcardFromLookup = useCallback(
        (word: string, context: string) => {
            if (!hasSession()) {
                message.info('Vui lòng đăng nhập để lưu flashcard.');
                return;
            }
            closeWordLookup();
            handleOpenFlashcardModal(word, context);
        },
        [closeWordLookup, handleOpenFlashcardModal]
    );

    // Intercept clicks on links inside the article to always open in a new tab
    const handleArticleContentClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
        const anchor = (e.target as HTMLElement).closest('a');
        if (anchor && anchor.getAttribute('href')) {
            e.preventDefault();
            e.stopPropagation();
            window.open(anchor.href, '_blank', 'noopener,noreferrer');
        }
    }, []);

    if (!item) return null;

    const fontSizeStyles = {
        normal: { fontSize: '16px', lineHeight: 1.8 },
        large: { fontSize: '18px', lineHeight: 1.85 },
        xlarge: { fontSize: '20px', lineHeight: 1.9 },
    }[fontSizeLevel];

    return (
        <>
            <Modal
                open={open}
                onCancel={onClose}
                footer={null}
                width={880}
                centered
                bodyStyle={{ padding: '28px 32px', maxHeight: '88vh', overflowY: 'auto' }}
                style={{ borderRadius: '20px' }}
            >
                {/* Header tags and Font size controls */}
                <NewsDetailHeader
                    categoryMeta={categoryMeta}
                    pubDate={displayItem?.publishDate ?? displayItem?.pubDate}
                    readingTime={displayItem?.readingTime}
                    fontSizeLevel={fontSizeLevel}
                    onFontSizeChange={setFontSizeLevel}
                />

                {/* Headline */}
                <h1
                    style={{
                        fontSize: '26px',
                        fontWeight: 800,
                        lineHeight: 1.35,
                        color: '#0f172a',
                        marginBottom: '12px',
                        letterSpacing: '-0.02em',
                    }}
                >
                    {displayItem?.title}
                </h1>

                {/* Standfirst / Summary */}
                {displayItem?.description && (
                    <div
                        style={{
                            fontSize: '16px',
                            lineHeight: 1.6,
                            color: '#475569',
                            fontWeight: 500,
                            marginBottom: '20px',
                            paddingLeft: '14px',
                            borderLeft: '3px solid #0284c7',
                        }}
                    >
                        {displayItem.description}
                    </div>
                )}

                {/* Author Byline */}
                {displayItem?.author && (
                    <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', marginBottom: '18px' }}>
                        Tác giả: <strong style={{ color: '#1e293b' }}>{displayItem.author}</strong> • Xuất bản bởi <strong>The Guardian</strong>
                    </div>
                )}

                {/* British Voice Audio Player Bar */}
                <NewsSpeechControlBar
                    isSpeaking={isSpeaking}
                    isPaused={isPaused}
                    speechRate={speechRate}
                    onSpeechRateChange={setSpeechRate}
                    onToggleSpeech={handleToggleSpeech}
                    onStopSpeech={handleStopSpeech}
                />

                {/* Main Featured Photo */}
                {displayItem?.thumbnail && (
                    <div style={{ borderRadius: '14px', overflow: 'hidden', marginBottom: '24px', background: '#f8fafc' }}>
                        <img
                            alt={displayItem.title}
                            src={displayItem.mainImageUrl || displayItem.thumbnail}
                            style={{ width: '100%', maxHeight: '420px', objectFit: 'cover', display: 'block' }}
                        />
                        {displayItem.mainImageCaption && (
                            <div style={{ padding: '8px 14px', background: '#f1f5f9', fontSize: '12px', color: '#64748b', fontStyle: 'italic' }}>
                                {displayItem.mainImageCaption}
                            </div>
                        )}
                    </div>
                )}

                {/* Article Content with Interactive Paragraphs */}
                {isLoadingFull ? (
                    <div style={{ padding: '40px 0', textAlign: 'center' }}>
                        <Spin size="large" />
                        <div style={{ marginTop: '12px', color: '#64748b', fontSize: '14px' }}>
                            Đang tải đầy đủ nội dung bài báo & toàn bộ hình ảnh minh họa từ The Guardian...
                        </div>
                    </div>
                ) : (
                    <div
                        className="guardian-full-article"
                        onClick={handleArticleContentClick}
                        style={{
                            ...fontSizeStyles,
                            color: '#334155',
                        }}
                    >
                        {articleBlocks.map((block) => {
                            if (block.isParagraph) {
                                return (
                                    <NewsParagraphItem
                                        key={block.id}
                                        blockId={block.id}
                                        text={block.text}
                                        html={block.html}
                                        isBlockquote={block.isBlockquote}
                                        isOpen={Boolean(openedParagraphs[block.id])}
                                        isTranslating={Boolean(translatingParagraphs[block.id])}
                                        translatedText={translatedParagraphs[block.id]}
                                        onToggleTranslate={handleToggleTranslateParagraph}
                                        onParagraphClick={handleParagraphClick}
                                    />
                                );
                            }

                            if (block.isTimestamp) {
                                return (
                                    <div
                                        key={block.id}
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            fontSize: '11px',
                                            fontWeight: 700,
                                            color: '#64748b',
                                            background: '#f1f5f9',
                                            border: '1px solid #e2e8f0',
                                            padding: '3px 10px',
                                            borderRadius: '12px',
                                            marginTop: '6px',
                                            marginBottom: '14px',
                                            letterSpacing: '0.02em',
                                        }}
                                    >
                                        <ClockCircleOutlined style={{ marginRight: 4 }} />
                                        <span>{block.text}</span>
                                    </div>
                                );
                            }

                            // Render non-paragraph block (figure, heading)
                            return (
                                <div
                                    key={block.id}
                                    dangerouslySetInnerHTML={{ __html: block.html }}
                                    style={{ marginBottom: '18px' }}
                                />
                            );
                        })}
                    </div>
                )}

                {/* Custom Embedded CSS for The Guardian Article Layout */}
                <NewsModalStyles />

                {/* Footer Actions & Learning Tips Callout */}
                <NewsDetailFooter
                    sourceLink={displayItem?.link}
                    onClose={onClose}
                    onCopySummary={handleCopySummary}
                />
            </Modal>

            {/* Quick Word Lookup Popover Card (Academic Dictionary) */}
            {activeWordLookup && (
                <NewsWordLookupPopover
                    lookup={activeWordLookup}
                    popoverRef={lookupPopoverRef}
                    onClose={closeWordLookup}
                    onPlayAudio={(word, audioUrl) => {
                        if (audioUrl) {
                            new Audio(audioUrl).play().catch(() => playSpeech(word));
                        } else {
                            playSpeech(word);
                        }
                    }}
                    onOpenFlashcard={handleOpenFlashcardFromLookup}
                />
            )}

            {/* Flashcard Quick Add Modal */}
            <FlashcardQuickAddModal
                open={flashcardModalOpen}
                activeWord={fcWord}
                activeContext={fcContext}
                selectedDeckId={fcSelectedDeckId}
                decks={decks}
                isLoadingDecks={isLoadingDecks}
                deckOptions={deckOptions}
                newDeckTitle={fcNewDeckTitle}
                isCreatingDeck={fcIsCreatingDeck}
                isAiLoading={fcAiLoading}
                enrichedResult={fcEnrichedResult}
                currentImageIndex={fcCurrentImageIndex}
                isChangingImage={fcIsChangingImage}
                isSaving={fcIsSaving}
                onClose={handleCloseFlashcardModal}
                onChangeWord={(val) => setFcWord(val)}
                onAiAnalyze={(w, ctx) => handleAiAnalyze(w, ctx)}
                onChangeSelectedDeck={(val) => setFcSelectedDeckId(val)}
                onChangeNewDeckTitle={(val) => setFcNewDeckTitle(val)}
                onQuickCreateDeck={handleQuickCreateDeck}
                onCycleNextImage={handleCycleNextImage}
                onUpdateMeaningVi={(val) => {
                    if (fcEnrichedResult) {
                        setFcEnrichedResult({ ...fcEnrichedResult, meaningVi: val });
                    }
                }}
                onPlayAudio={(w, url) => {
                    if (url) {
                        new Audio(url).play().catch(() => playSpeech(w));
                    } else {
                        playSpeech(w);
                    }
                }}
                onSaveCard={handleSaveCard}
            />
        </>
    );
};
