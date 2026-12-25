import { isSpeakingPractice } from '../../utils/speakingAttemptMode';
import { type FC, useState } from 'react';
import { createPortal } from 'react-dom';
import { BulbOutlined, CheckCircleFilled, MinusCircleOutlined } from '@ant-design/icons';
import { Button, Card, Col, Empty, Flex, Grid, Row, Space } from 'antd';
import type { PracticeSessionDto, PracticeSessionResultDto } from '../../types/session.types';
import { ReviewCopilotDrawer } from '../ReviewCopilotDrawer';
import { useSpeakingReviewCopilot } from '../../hooks/useSpeakingReviewCopilot';
import { getSpeakingPromptEntries } from './speakingSessionReview.utils';
import { SpeakingReviewHeaderCard } from './SpeakingReviewHeaderCard';
import { SpeakingPromptCard } from './SpeakingPromptCard';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';

interface SpeakingSessionReviewProps {
    session: PracticeSessionDto;
    result: PracticeSessionResultDto | null;
    canSubmitNow: boolean;
    submitLoading: boolean;
    headerSlot?: HTMLElement | null;
    onSubmit: () => void;
    onBackToRunner: () => void;
    onBackToLibrary: () => void;
}

export const SpeakingSessionReview: FC<SpeakingSessionReviewProps> = ({
    session,
    result,
    canSubmitNow,
    submitLoading,
    headerSlot,
    onSubmit,
    onBackToRunner,
    onBackToLibrary,
}) => {
    const {
        baseContext,
        copilotOpen,
        setCopilotOpen,
        copilotMessages,
        copilotDraftMessage,
        setCopilotDraftMessage,
        copilotStreamingMessageId,
        copilotErrorMessage,
        copilotFocuses,
        setCopilotFocuses,
        copilotComposerFocusSignal,
        setCopilotComposerFocusSignal,
        copilotReservedWidth,
        setCopilotReservedWidth,
        stopCopilotStream,
        handleSendCopilotMessage,
    } = useSpeakingReviewCopilot({ session });

    const { lg: twoColumns } = Grid.useBreakpoint();
    const promptEntries = getSpeakingPromptEntries(session);
    const [selection, setSelection] = useState<string>();
    const selected = promptEntries.find(item => item.question.id === selection) ?? promptEntries[0];
    const parts = Array.from(new Set(promptEntries.map(item => item.partId)));
    const isRescoreMode = session.status !== 'InProgress';
    const speakingAnswers = new Map(
        session.answers
            .filter((answer) => !!answer.speakingQuestionId)
            .map((answer) => [answer.speakingQuestionId!, answer]),
    );

    return (
        <>
            {headerSlot && result?.speakingScore != null ? createPortal(
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        minWidth: 0,
                        width: 'auto',
                        maxWidth: '100%',
                        overflow: 'hidden',
                        flex: '0 0 auto',
                    }}
                >
                    <Button
                        type="text"
                        onClick={() => setCopilotOpen((prev) => !prev)}
                        style={{
                            height: 40,
                            marginLeft: 10,
                            paddingInline: 16,
                            borderRadius: 999,
                            border: copilotOpen ? '1px solid #93c5fd' : '1px solid #dbeafe',
                            background: copilotOpen
                                ? 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)'
                                : 'linear-gradient(135deg, #ffffff 0%, #f8fbff 100%)',
                            color: '#1d4ed8',
                            fontWeight: 700,
                            boxShadow: 'none',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                        }}
                    >
                        <Space size={8}>
                            <BulbOutlined />
                            <span>Hỏi AI</span>
                        </Space>
                    </Button>
                </div>,
                headerSlot,
            ) : null}

            <div
                style={{
                    width: '100%',
                    paddingRight: copilotOpen ? copilotReservedWidth : 0,
                    transition: 'padding-right 0.2s ease',
                }}
            >
                <Flex vertical gap={20} style={{ maxWidth: 1200, marginInline: 'auto' }}>
                    <SpeakingReviewHeaderCard
                        session={session}
                        result={result}
                        promptCount={promptEntries.length}
                        canSubmitNow={canSubmitNow}
                        submitLoading={submitLoading}
                        isRescoreMode={isRescoreMode}
                        onSubmit={onSubmit}
                        onBackToRunner={onBackToRunner}
                        onBackToLibrary={onBackToLibrary}
                    />

                    {promptEntries.length === 0 ? (
                        <Card style={{ borderRadius: 24, textAlign: 'center' }}>
                            <Empty image={APP_EMPTY_IMAGE} imageStyle={{ height: 88 }} description="Bài này chưa có câu hỏi luyện nói." />
                        </Card>
                    ) : (
                        <Row gutter={[20, 16]}>
                            <Col xs={24} lg={7}>
                                <Card
                                    style={{
                                        borderRadius: 18,
                                        ...(twoColumns && {
                                            position: 'sticky',
                                            top: 76,
                                            maxHeight: 'calc(100dvh - 88px)',
                                            overflowY: 'auto',
                                        }),
                                    }}
                                    styles={{ body: { padding: 20 } }}
                                >
                                    <Flex vertical gap={16}>
                                        <strong style={{ fontSize: 18 }}>Câu trả lời của bạn</strong>
                                        <Flex gap={12} wrap style={{ fontSize: 13 }}>
                                            <span><CheckCircleFilled style={{ color: '#078466' }} /> Đã ghi âm</span>
                                            <span><MinusCircleOutlined /> Còn thiếu</span>
                                        </Flex>
                                        {parts.map(id => {
                                            const questions = promptEntries.filter(item => item.partId === id);
                                            return <Flex key={id} vertical gap={10} style={{ borderTop: '1px solid #e4ebf5', paddingTop: 14 }}>
                                                <strong>Phần {questions[0].partNumber}</strong>
                                                <Flex wrap gap={8}>
                                                    {questions.map(item => {
                                                        const saved = !!speakingAnswers.get(item.question.id)?.audioUrl;
                                                        const active = item === selected;
                                                        return <Button key={item.question.id} aria-pressed={active}
                                                            aria-label={`Phần ${item.partNumber}, câu ${item.promptIndex}, ${saved ? 'đã ghi âm' : 'chưa ghi âm'}`}
                                                            type={active ? 'primary' : 'default'}
                                                            style={{ minWidth: 58, height: 40, boxShadow: 'none' }}
                                                            icon={saved ? <CheckCircleFilled style={{ color: active ? 'white' : '#078466' }} /> : <MinusCircleOutlined />}
                                                            onClick={() => setSelection(item.question.id)}>
                                                            {item.promptIndex}
                                                        </Button>;
                                                    })}
                                                </Flex>
                                            </Flex>;
                                        })}
                                    </Flex>
                                </Card>
                            </Col>
                            <Col xs={24} lg={17}>
                                <SpeakingPromptCard
                                    key={selected.question.id}
                                    showQuestion={session.status !== 'InProgress' || isSpeakingPractice(session.sessionId)}
                                    entry={selected}
                                    answer={speakingAnswers.get(selected.question.id)}
                                    hasSpeakingScore={result?.speakingScore != null}
                                    onFocusCopilot={(focusPayload) => {
                                        setCopilotFocuses([focusPayload]);
                                        setCopilotOpen(true);
                                        setCopilotComposerFocusSignal((prev) => prev + 1);
                                    }}
                                />
                            </Col>
                        </Row>
                    )}
                </Flex>
            </div>

            <ReviewCopilotDrawer
                open={copilotOpen}
                loadingContext={false}
                context={baseContext}
                messages={copilotMessages}
                draftMessage={copilotDraftMessage}
                isStreaming={!!copilotStreamingMessageId}
                errorMessage={copilotErrorMessage}
                focusComposerSignal={copilotComposerFocusSignal}
                focusChips={copilotFocuses}
                onClose={() => {
                    stopCopilotStream();
                    setCopilotOpen(false);
                }}
                onDraftChange={setCopilotDraftMessage}
                onSendMessage={handleSendCopilotMessage}
                onStopStreaming={stopCopilotStream}
                onClearFocus={() => setCopilotFocuses([])}
                onRemoveFocus={(focusToRemove) =>
                    setCopilotFocuses((current) =>
                        current.filter((focus) => focus.label !== focusToRemove.label),
                    )
                }
                onClearSelection={() => { }}
                selectionChipLabel=""
                onReservedWidthChange={setCopilotReservedWidth}
            />
        </>
    );
};
