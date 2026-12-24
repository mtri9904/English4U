import { type ForwardedRef, forwardRef } from 'react';
import { Button, Input, Space } from 'antd';
import { CloseOutlined, PushpinOutlined, ScissorOutlined, ArrowUpOutlined, StopOutlined } from '@ant-design/icons';
import type { CopilotFocusPayload } from '../../types/copilot.types';



interface CopilotChatComposerProps {
    draftMessage: string;
    loadingContext: boolean;
    hasContext: boolean;
    isStreaming: boolean;
    canSend: boolean;
    focusChips: CopilotFocusPayload[];
    hasSelection: boolean;
    selectionChipLabel?: string;
    onDraftChange: (value: string) => void;
    onSubmit: () => void;
    onClearFocus: () => void;
    onRemoveFocus: (focus: CopilotFocusPayload) => void;
    onClearSelection: () => void;
    onStopStreaming: () => void;
}

export const CopilotChatComposer = forwardRef((
    {
        draftMessage,
        loadingContext,
        hasContext,
        isStreaming,
        canSend,
        focusChips,
        hasSelection,
        selectionChipLabel,
        onDraftChange,
        onSubmit,
        onClearFocus,
        onRemoveFocus,
        onClearSelection,
        onStopStreaming,
    }: CopilotChatComposerProps,
    ref: ForwardedRef<any>,
) => {
    const hasFocus = focusChips.length > 0;
    const hasContextCards = hasSelection || hasFocus;

    return (
        <div className="border border-slate-300 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100"
            style={{
                margin: 14,
                padding: 12,
                borderRadius: 18,
                background: '#ffffff',
                position: 'relative',
                zIndex: 1,
                flexShrink: 0,
                pointerEvents: 'auto',
            }}
        >
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {hasContextCards ? (
                    <div
                        style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 8,
                            padding: 10,
                            border: '1px solid #dbeafe',
                            borderRadius: 16,
                            background: '#f8fbff',
                        }}
                    >
                        {focusChips.map((focus) => (
                            <div
                                key={focus.questionNumber != null ? `focus-${focus.questionNumber}` : focus.label}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    maxWidth: '100%',
                                    padding: '6px 10px',
                                    borderRadius: 999,
                                    border: '1px solid #fde68a',
                                    background: '#fffbeb',
                                    color: '#92400e',
                                }}
                            >
                                <PushpinOutlined />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {focus.label}
                                </span>
                                <Button
                                    size="small"
                                    type="text"
                                    icon={<CloseOutlined />}
                                    aria-label="Bỏ câu đã ghim" onClick={() => onRemoveFocus(focus)}
                                    style={{ color: '#92400e' }}
                                />
                            </div>
                        ))}

                        {hasSelection ? (
                            <div
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    maxWidth: '100%',
                                    padding: '6px 10px',
                                    borderRadius: 999,
                                    border: '1px solid #bfdbfe',
                                    background: '#eff6ff',
                                    color: '#1d4ed8',
                                }}
                            >
                                <ScissorOutlined />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {selectionChipLabel || 'Từ khóa trích đoạn'}
                                </span>
                                <Button
                                    size="small"
                                    type="text"
                                    icon={<CloseOutlined />}
                                    aria-label="Bỏ đoạn trích" onClick={onClearSelection}
                                    style={{ color: '#1d4ed8' }}
                                />
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <Input.TextArea
                    ref={ref}
                    value={draftMessage}
                    disabled={loadingContext || !hasContext || isStreaming}
                    variant="borderless"
                    aria-label="Câu hỏi cho gia sư AI"
                    style={{ padding: 2, fontSize: 15 }}
                    autoSize={{ minRows: 2, maxRows: 5 }}
                    placeholder="Bạn muốn hỏi gì về bài làm?"
                    onChange={(event) => onDraftChange(event.target.value)}
                    onPressEnter={(event) => {
                        if (!event.shiftKey && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            onSubmit();
                        }
                    }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
                    {focusChips.length > 1 ? (
                        <Button type="link" size="small" onClick={onClearFocus}>Bỏ ghim tất cả</Button>
                    ) : (
                        <span className="text-xs text-slate-600">
                            <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-1 font-sans">Ctrl + L</kbd> Gắn đoạn đã chọn
                        </span>
                    )}
                    {isStreaming ? (
                        <Button shape="round" icon={<StopOutlined />} onClick={onStopStreaming}>Dừng</Button>
                    ) : (
                        <Button type="primary" shape="round" icon={<ArrowUpOutlined />}
                            disabled={!canSend} onClick={onSubmit}>Gửi</Button>
                    )}
                </div>
            </Space>
        </div>
    );
});

CopilotChatComposer.displayName = 'CopilotChatComposer';

