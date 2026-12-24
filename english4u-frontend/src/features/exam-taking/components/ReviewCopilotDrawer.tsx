import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Button, Space, Typography } from 'antd';
import { ArrowDownOutlined, CloseOutlined } from '@ant-design/icons';
import type { CopilotChatMessage, CopilotFocusPayload, CopilotReplayAction, ReviewCopilotContext } from '../types/copilot.types';
import { COPILOT_PANEL_FIXED_TOP } from '../constants/reviewCopilot.constants';
import { useCopilotDrawerResize } from '../hooks/useCopilotDrawerResize';
import { CopilotEmptySuggestions } from './copilot/CopilotEmptySuggestions';
import { CopilotMessageItem } from './copilot/CopilotMessageItem';
import { CopilotChatComposer } from './copilot/CopilotChatComposer';

const { Text, Title } = Typography;

export interface ReviewCopilotDrawerProps {
    open: boolean;
    loadingContext: boolean;
    context: ReviewCopilotContext | null;
    messages: CopilotChatMessage[];
    draftMessage: string;
    isStreaming: boolean;
    errorMessage?: string | null;
    focusComposerSignal: number;
    focusChips: CopilotFocusPayload[];
    onClose: () => void;
    onDraftChange: (nextValue: string) => void;
    onSendMessage: (message: string) => void;
    onStopStreaming: () => void;
    onClearFocus: () => void;
    onRemoveFocus: (focus: CopilotFocusPayload) => void;
    onClearSelection: () => void;
    selectionChipLabel?: string;
    onReservedWidthChange?: (nextWidth: number) => void;
    activeReplay?: CopilotReplayAction | null;
    onPlayReplayAction?: (action: CopilotReplayAction) => void;
}

export const ReviewCopilotDrawer = ({
    open,
    loadingContext,
    context,
    messages,
    draftMessage,
    isStreaming,
    errorMessage,
    focusComposerSignal,
    focusChips,
    onClose,
    onDraftChange,
    onSendMessage,
    onStopStreaming,
    onClearFocus,
    onRemoveFocus,
    onClearSelection,
    selectionChipLabel,
    onReservedWidthChange,
    activeReplay,
    onPlayReplayAction,
}: ReviewCopilotDrawerProps) => {
    const thread = useRef<HTMLDivElement>(null);
    const following = useRef(true);
    const [showLatest, setShowLatest] = useState(false);
    const goToLatest = () => {
        following.current = true;
        setShowLatest(false);
        if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
    };
    const composerRef = useRef<any>(null);

    const {
        actualPanelWidth,
        canResize,
        handleResizeStart,
    } = useCopilotDrawerResize(open, onReservedWidthChange);

    const canSend = draftMessage.trim().length > 0 && !loadingContext && !isStreaming && !!context;

    useEffect(() => {
        if (open) goToLatest();
    }, [open, context?.sessionId, messages.length]);

    useEffect(() => {
        if (following.current && thread.current) thread.current.scrollTop = thread.current.scrollHeight;
    }, [messages, isStreaming, loadingContext]);

    useEffect(() => {
        if (!open) {
            return;
        }

        const timer = window.setTimeout(() => {
            composerRef.current?.resizableTextArea?.textArea?.focus();
        }, 30);

        return () => window.clearTimeout(timer);
    }, [open, focusComposerSignal]);

    const handleSubmit = () => {
        const trimmed = draftMessage.trim();
        if (!trimmed || !canSend) {
            return;
        }

        onSendMessage(trimmed);
    };

    if (!open || typeof document === 'undefined') {
        return null;
    }

    const panelNode = (
        <div
            style={{
                position: 'fixed',
                top: COPILOT_PANEL_FIXED_TOP,
                right: 0,
                bottom: 0,
                zIndex: 1200,
                display: 'flex',
                alignItems: 'stretch',
                gap: 16,
                pointerEvents: 'auto',
            }}
        >
            <style>{`
                @keyframes copilot-thinking-shimmer {
                    0% {
                        background-position: 220% 50%;
                    }
                    100% {
                        background-position: -40% 50%;
                    }
                }
            `}</style>
            <section
                data-copilot-drawer-root="true"
                aria-label="AI Copilot"
                style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    width: actualPanelWidth,
                    minWidth: actualPanelWidth,
                    maxWidth: actualPanelWidth,
                    height: `calc(100dvh - ${COPILOT_PANEL_FIXED_TOP}px)`,
                    borderLeft: '1px solid #dbeafe',
                    borderTop: '1px solid #dbeafe',
                    borderRadius: '24px 0 0 0',
                    overflow: 'hidden',
                    overflowX: 'hidden',
                    background: '#fff',
                    boxShadow: '0 18px 42px rgba(15, 23, 42, 0.16)',
                    pointerEvents: 'auto',
                }}
            >
                {canResize ? (
                    <div
                        role="separator"
                        aria-orientation="vertical"
                        onPointerDown={handleResizeStart}
                        style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: -10,
                            width: 18,
                            cursor: 'col-resize',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                        }}
                    >
                        <div
                            style={{
                                width: 4,
                                height: 72,
                                borderRadius: 999,
                                background: '#93c5fd',
                                boxShadow: '0 0 0 7px rgba(219, 234, 254, 0.8)',
                            }}
                        />
                    </div>
                ) : null}

                <div
                    style={{
                        borderBottom: '1px solid #e2e8f0',
                        padding: '14px 18px 12px',
                        background: 'rgba(255,255,255,0.95)',
                        backdropFilter: 'blur(12px)',
                    }}
                >
                    <div className="flex items-center gap-3">
                        <img src="/images/ai-tutor.svg" alt="" width={40} height={40} className="shrink-0" />
                        <div className="flex-1">
                            <Title level={5} style={{ margin: 0 }}>Hỏi AI</Title>
                            <div className="text-xs text-slate-600">Xem lại bài làm{context?.skillType && ' · ' + context.skillType}</div>
                        </div>
                        <Button type="text" icon={<CloseOutlined />} onClick={onClose} aria-label="Đóng Hỏi AI" />
                    </div>
                </div>

                <div ref={thread} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-5"
                    onScroll={({ currentTarget: el }) => {
                        following.current = el.scrollHeight - el.clientHeight - el.scrollTop < 48;
                        setShowLatest(!following.current);
                    }}>
                    {loadingContext ? (
                        <div
                            style={{
                                minHeight: '100%',
                                display: 'grid',
                                placeItems: 'center',
                                padding: '32px 0',
                            }}
                        >
                            <Space direction="vertical" size={12} align="center">
                                <Title level={5} style={{ margin: 0 }}>Đang tải tài liệu...</Title>
                                <Text type="secondary">Hệ thống đang chuẩn bị toàn bộ bài review cho Copilot.</Text>
                            </Space>
                        </div>
                    ) : messages.length === 0 ? (
                        <CopilotEmptySuggestions
                            skillType={context?.skillType}
                            onSendMessage={onSendMessage}
                        />
                    ) : (
                        <div className="flex flex-col gap-6">
                            {messages.map((msg) => (
                                <CopilotMessageItem
                                    key={msg.id}
                                    message={msg}
                                    skillType={context?.skillType}
                                    activeReplay={activeReplay}
                                    onPlayReplayAction={onPlayReplayAction}
                                />
                            ))}
                        </div>
                    )}

                    {errorMessage ? (
                        <Alert
                            style={{ marginTop: 16 }}
                            type="error"
                            showIcon
                            message={errorMessage}
                        />
                    ) : null}

                    {showLatest && messages.length > 0 && (
                        <div className="sticky bottom-0 flex justify-center">
                            <Button shape="round" icon={<ArrowDownOutlined />} onClick={goToLatest}>Tin mới nhất</Button>
                        </div>
                    )}
                </div>

                <CopilotChatComposer
                    ref={composerRef}
                    draftMessage={draftMessage}
                    loadingContext={loadingContext}
                    hasContext={!!context}
                    isStreaming={isStreaming}
                    canSend={canSend}
                    focusChips={focusChips}
                    hasSelection={!!context?.selectedText?.trim()}
                    selectionChipLabel={selectionChipLabel}
                    onDraftChange={onDraftChange}
                    onSubmit={handleSubmit}
                    onClearFocus={onClearFocus}
                    onRemoveFocus={onRemoveFocus}
                    onClearSelection={onClearSelection}
                    onStopStreaming={onStopStreaming}
                />
            </section>
        </div>
    );

    return createPortal(panelNode, document.body);
};
