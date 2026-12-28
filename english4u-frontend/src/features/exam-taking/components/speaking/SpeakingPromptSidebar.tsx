import React from 'react';
import { Button, Card, Col, Space, Tag, Typography } from 'antd';
import { CheckCircleOutlined, LoadingOutlined } from '@ant-design/icons';
import type { SpeakingPromptEntry } from '../../utils/speakingSession.utils';

const { Paragraph, Text, Title } = Typography;

interface SpeakingPromptSidebarProps {
    practice: boolean;
    promptEntries: SpeakingPromptEntry[];
    activeQuestionId: string;
    lockedPart2QuestionIds: Set<string>;
    uploadingQuestionIds: string[];
    hasPromptResponse: (questionId: string) => boolean;
    hasResolvedTranscriptOrAnalytics: (questionId: string) => boolean;
    isRecording: boolean;
    isPreparingPromptPlayback: boolean;
    isPromptPlaying: boolean;
    hasQueuedAutoRecording: boolean;
    isTransitioning: boolean;
    onSelectPrompt: (questionId: string) => void;
}

export const SpeakingPromptSidebar: React.FC<SpeakingPromptSidebarProps> = ({
    practice,
    promptEntries,
    activeQuestionId,
    lockedPart2QuestionIds,
    uploadingQuestionIds,
    hasPromptResponse,
    hasResolvedTranscriptOrAnalytics,
    isRecording,
    isPreparingPromptPlayback,
    isPromptPlaying,
    hasQueuedAutoRecording,
    isTransitioning,
    onSelectPrompt,
}) => {
    return (
        <Col xs={24} xl={8} className="speaking-runner-sidebar-col">
            <Card className="speaking-runner-sidebar-card">
                <Space direction="vertical" size={14} style={{ width: '100%' }}>
                    <Title level={5} style={{ margin: 0 }}>
                        Tiến trình bài nói
                    </Title>
                    <Paragraph style={{ margin: 0, color: '#64748b' }}>
                        {practice ? 'Chọn câu để nghe lại bản ghi hoặc ghi âm lại.' : 'Lắng nghe James. Khi thi thử, chỉ Cue Card ở Part 2 được hiển thị. Micro tự bật khi đến lượt bạn nói.'}
                    </Paragraph>

                    <div className="speaking-runner-prompt-list">
                        {promptEntries.map((entry) => {
                            const hasResponse = hasPromptResponse(entry.question.id);
                            const isActive = entry.question.id === activeQuestionId;
                            const isLocked = lockedPart2QuestionIds.has(entry.question.id);
                            const isUploading =
                                uploadingQuestionIds.includes(entry.question.id) &&
                                !hasResolvedTranscriptOrAnalytics(entry.question.id);

                            return (
                                <Button
                                    key={entry.question.id}
                                    block
                                    className={isActive ? 'speaking-current' : undefined}
                                    disabled={
                                        !isActive ||
                                        isLocked ||
                                        isRecording ||
                                        isPreparingPromptPlayback ||
                                        isPromptPlaying ||
                                        hasQueuedAutoRecording ||
                                        isTransitioning
                                    }
                                    onClick={() => onSelectPrompt(entry.question.id)}
                                    style={{
                                        height: 'auto',
                                        textAlign: 'left',
                                        justifyContent: 'flex-start',
                                        padding: 12,
                                        borderRadius: 10,
                                    }}
                                >
                                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                                        <Space wrap>
                                            <Text strong style={{ color: isActive ? '#154aa8' : '#0f172a' }}>
                                                Part {entry.partNumber ?? '—'} · Câu {entry.promptIndex}
                                            </Text>
                                            {isUploading ? (
                                                <Tag icon={<LoadingOutlined />} color="processing">
                                                    Đang lưu
                                                </Tag>
                                            ) : isLocked ? (
                                                <Tag color="default">Chờ câu trước</Tag>
                                            ) : hasResponse ? (
                                                <Tag icon={<CheckCircleOutlined />} color="success">
                                                    Đã có phản hồi
                                                </Tag>
                                            ) : (
                                                <Tag>Chưa trả lời</Tag>
                                            )}
                                        </Space>
                                        {practice && <Text
                                            style={{
                                                color: isActive ? '#154aa8' : '#475569',
                                                whiteSpace: 'normal',
                                            }}
                                        >
                                            {entry.question.content}
                                        </Text>}
                                    </Space>
                                </Button>
                            );
                        })}
                    </div>
                </Space>
            </Card>
        </Col>
    );
};

