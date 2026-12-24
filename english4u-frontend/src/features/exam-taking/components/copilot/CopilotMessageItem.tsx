import { Button, Typography } from 'antd';
import { PauseCircleOutlined, PlayCircleOutlined, PushpinOutlined, ScissorOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import type { CopilotChatMessage, CopilotReplayAction } from '../../types/copilot.types';
import { thinkingPlaceholderText } from '../../constants/reviewCopilot.constants';
import { formatCopilotMarkdown, markdownComponents } from '../../utils/reviewCopilotMarkdown.utils';

interface CopilotMessageItemProps {
    message: CopilotChatMessage;
    skillType?: string | null;
    activeReplay?: CopilotReplayAction | null;
    onPlayReplayAction?: (action: CopilotReplayAction) => void;
}

export const CopilotMessageItem = ({
    message,
    skillType,
    activeReplay,
    onPlayReplayAction,
}: CopilotMessageItemProps) => {
    const isUser = message.role === 'user';
    const isStreamingMessage = message.status === 'streaming';
    const formattedMessageContent = isUser ? message.content : formatCopilotMarkdown(message.content, skillType);
    const isThinkingPlaceholder = isStreamingMessage && !formattedMessageContent.trim();

    return (
        <article className="min-w-0 text-[15px] leading-7 text-slate-700 [overflow-wrap:anywhere]">
            {isUser ? (
                <div className="ml-auto w-fit max-w-[92%] rounded-2xl rounded-tr-sm bg-blue-50 px-4 py-3 text-[#122d58]">
                    {(message.focusChips?.length || message.selectionLabel) ? (
                        <div className="mb-1 flex flex-wrap gap-2 text-xs font-semibold text-blue-700">
                            {message.focusChips?.map(chip => (
                                <span key={chip.label}><PushpinOutlined /> {chip.label}</span>
                            ))}
                            {message.selectionLabel && <span><ScissorOutlined /> {message.selectionLabel}</span>}
                        </div>
                    ) : null}
                    <div className="whitespace-pre-wrap">{message.content}</div>
                </div>
            ) : (
                <>
                    <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#10254a]">
                        <img src="/images/ai-tutor.svg" alt="" width={28} height={28} className="shrink-0" />
                        Gia sư AI
                        {isStreamingMessage && <span className="text-xs font-normal text-slate-600" role="status">
                            {isThinkingPlaceholder ? thinkingPlaceholderText : 'Đang trả lời…'}
                        </span>}
                    </div>
                    <div className="min-w-0 [&_pre]:overflow-x-auto [&_table]:block [&_table]:overflow-x-auto">
                        <ReactMarkdown components={markdownComponents}>
                            {isStreamingMessage && !isThinkingPlaceholder ? `${formattedMessageContent}▍` : formattedMessageContent}
                        </ReactMarkdown>
                        {!isStreamingMessage && message.replayActions?.map(action => {
                            const playing = activeReplay === action;
                            return (
                                <div key={[action.questionNumber, action.answerTimestampLabel, action.playAtSecond, action.endAtSecond].join('-')} className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <Button type={playing ? 'primary' : 'default'} aria-pressed={playing}
                                            aria-label={`${playing ? 'Dừng' : 'Nghe'} câu ${action.questionNumber}, ${action.answerTimestampLabel}`}
                                            icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                                            onClick={() => onPlayReplayAction?.(action)}>
                                            {playing ? 'Dừng' : 'Nghe'} câu {action.questionNumber}
                                        </Button>
                                        <span className="text-sm font-semibold tabular-nums text-blue-800">
                                            {action.answerTimestampLabel ?? action.timestampLabel}
                                        </span>
                                    </div>
                                    <div className="mt-2 text-xs text-slate-600">Phát kèm ngữ cảnh từ {action.timestampLabel}</div>
                                    {action.transcriptSnippet && (
                                        <details className="mt-2 text-sm">
                                            <summary className="cursor-pointer text-blue-700">Xem lời thoại</summary>
                                            <p className="mt-2 leading-relaxed text-slate-800">{action.transcriptSnippet}</p>
                                        </details>
                                    )}
                                </div>
                            );
                        })}
                        {!isStreamingMessage && message.status !== 'error' && (
                            <Typography.Text type="secondary" copyable={{
                                text: message.content, tooltips: ['Sao chép câu trả lời', 'Đã sao chép'],
                            }}>Sao chép</Typography.Text>
                        )}
                    </div>
                </>
            )}
        </article>
    );
};
