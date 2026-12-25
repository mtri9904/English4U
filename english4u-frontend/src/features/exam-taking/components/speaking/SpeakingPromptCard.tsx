import { CueCardText } from '@/shared/CueCardText';
import React from 'react';
import { Alert, Button, Card, Col, Flex, Progress, Row, Space, Tag, Typography } from 'antd';
import { ClockCircleOutlined, DashboardOutlined, RobotOutlined, SoundOutlined } from '@ant-design/icons';
import type { PracticeSessionAnswerDto } from '../../types/session.types';
import type { CopilotFocusPayload } from '../../types/copilot.types';
import { countSpokenWords, estimateWordsPerMinute } from '../../utils/speakingPlayback.utils';
import {
    audioQualityLabelMap,
    criteriaNameMap,
    formatEvidenceItem,
    formatPercent,
    getAudioQualityColor,
    getLowConfidenceWords,
    speakingCoverageLabelMap,
    speakingPaceLabelMap,
    type SpeakingPromptEntry,
} from './speakingSessionReview.utils';

const { Paragraph, Text, Title } = Typography;

interface SpeakingPromptCardProps {
    showQuestion: boolean;
    entry: SpeakingPromptEntry;
    answer?: PracticeSessionAnswerDto;
    hasSpeakingScore: boolean;
    onFocusCopilot: (focus: CopilotFocusPayload) => void;
}

export const SpeakingPromptCard: React.FC<SpeakingPromptCardProps> = ({
    showQuestion,
    entry,
    answer,
    hasSpeakingScore,
    onFocusCopilot,
}) => {
    const hasSavedAudio = !!answer?.audioUrl;
    const responseText = answer?.transcriptText || answer?.answerText || null;
    const speakingAnalytics = answer?.speakingAnalytics ?? null;
    const wordCount = speakingAnalytics?.wordCount ?? countSpokenWords(answer?.transcriptText);
    const estimatedWpm = speakingAnalytics?.wordsPerMinute ?? estimateWordsPerMinute(answer?.transcriptText, answer?.durationSeconds);
    const lowConfidenceWords = getLowConfidenceWords(speakingAnalytics);

    return (
        <Card style={{ borderRadius: 18, overflowWrap: 'anywhere' }}>
            <Space direction="vertical" size={14} style={{ width: '100%' }}>
                <Space wrap style={{ width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Space wrap>
                        <Text strong style={{ color: '#1754c4', fontSize: 16 }}>Phần {entry.partNumber} · Câu {entry.promptIndex}</Text>
                        {!hasSavedAudio && <Tag>Chưa có bản ghi</Tag>}
                        {answer?.scoreEarned != null && hasSpeakingScore && <Tag color="blue">{answer.scoreEarned.toFixed(1)} điểm</Tag>}
                    </Space>
                    {hasSpeakingScore ? (
                        <Button
                            type="default"
                            icon={<RobotOutlined style={{ color: '#8b5cf6' }} />}
                            size="small"
                            onClick={() => {
                                const focusPayload: CopilotFocusPayload = {
                                    label: `Part ${entry.partNumber ?? ''} Q${entry.promptIndex}`,
                                    text: `Câu hỏi Speaking: "${entry.question.content}"\n\nPhản hồi nháp/ghi chú: "${responseText || 'Chưa trả lời.'}"`,
                                    questionNumber: entry.promptIndex,
                                    images: [],
                                };
                                onFocusCopilot(focusPayload);
                            }}
                        >
                            Hỏi AI
                        </Button>
                    ) : null}
                </Space>

                {showQuestion && <div>
                    {entry.partDescription ? (
                        <Paragraph style={{ marginBottom: 8, color: '#475569' }}>{entry.partDescription}</Paragraph>
                    ) : null}
                    <Title level={4} style={{ margin: 0 }}>{entry.question.content}</Title>
                </div>}

                {showQuestion && entry.question.cueCardPoints ? (
                    <Alert
                        type="info"
                        showIcon
                        message="Gợi ý triển khai"
                        description={<CueCardText text={entry.question.cueCardPoints} />}
                    />
                ) : null}

                {answer?.audioUrl ? (
                    <div>
                        <Text strong style={{ display: 'block', marginBottom: 8 }}>
                            <SoundOutlined /> Nghe lại câu trả lời
                        </Text>
                        <audio aria-label="Nghe lại câu trả lời" controls preload="metadata" src={answer.audioUrl} style={{ width: '100%' }} />
                    </div>
                ) : null}

                {hasSavedAudio && (
                    <Flex vertical gap={14} style={{ background: '#f6f9fd', padding: 16, borderRadius: 12 }}>
                        <Row gutter={[20, 16]}>
                            <Col xs={24} md={12}>
                                <Text type="secondary"><ClockCircleOutlined /> Thời lượng bản ghi</Text>
                                <Title level={5} style={{ margin: '4px 0' }}>
                                    {answer?.durationSeconds != null ? `${answer.durationSeconds.toFixed(1)} giây` : 'Chưa đo được'}
                                    {speakingAnalytics?.targetDurationSeconds ? ` · Gợi ý ${speakingAnalytics.targetDurationSeconds} giây` : ''}
                                </Title>
                                {speakingAnalytics?.coverageRatio != null &&
                                    <Progress percent={Math.min(100, speakingAnalytics.coverageRatio * 100)}
                                        strokeColor="#1754c4" size="small" showInfo={false} />}
                                {speakingAnalytics?.coverageLabel && speakingAnalytics.coverageRatio != null &&
                                    <div>{speakingCoverageLabelMap[speakingAnalytics.coverageLabel]} · {formatPercent(speakingAnalytics.coverageRatio)} thời lượng gợi ý</div>}
                            </Col>
                            <Col xs={24} md={12}>
                                <Text type="secondary"><DashboardOutlined /> Tốc độ trung bình</Text>
                                <Title level={5} style={{ margin: '4px 0' }}>
                                    {estimatedWpm && estimatedWpm > 0 ? `${Math.round(estimatedWpm)} từ/phút` : 'Chưa đo được'}
                                    {estimatedWpm && estimatedWpm > 0 && speakingAnalytics?.paceLabel ? ` · ${speakingPaceLabelMap[speakingAnalytics.paceLabel]}` : ''}
                                </Title>
                                {wordCount > 0 ? `Nhận diện được ${wordCount} từ. Mốc luyện tập của English4U là 85–155 từ/phút.` :
                                    hasSpeakingScore ? 'Chưa nhận diện được từ nào. Hãy nghe lại bản ghi để kiểm tra âm thanh.' : 'Tốc độ sẽ hiển thị khi có bản chép lời.'}
                            </Col>
                        </Row>
                        {speakingAnalytics && <>
                            <Space wrap size={[12, 8]}>
                                {speakingAnalytics.audioQualityLabel && <Tag color={getAudioQualityColor(speakingAnalytics.audioQualityLabel)}>
                                    Âm thanh · {audioQualityLabelMap[speakingAnalytics.audioQualityLabel] ?? 'Chưa đánh giá'}
                                </Tag>}
                                {speakingAnalytics.speechRatio != null && <span>Có giọng nói trong <strong>{formatPercent(speakingAnalytics.speechRatio)}</strong> thời gian ghi âm</span>}
                                {speakingAnalytics.pauseCount != null && <span>Tạm dừng {speakingAnalytics.pauseCount} lần
                                    {speakingAnalytics.totalPauseSeconds != null && ` · Tổng cộng ${speakingAnalytics.totalPauseSeconds.toFixed(1)} giây`}</span>}
                            </Space>
                            {wordCount > 0 && <div style={{ borderLeft: '3px solid #2864dc', paddingLeft: 12 }}>
                                <Text strong>Lần luyện tiếp theo</Text>
                                <div>{speakingAnalytics.coverageLabel === 'too_short' ? 'Thử mở rộng câu trả lời bằng một lý do và một ví dụ cụ thể.' :
                                    ['fast', 'very_fast'].includes(speakingAnalytics.paceLabel ?? '') ? 'Thử nói chậm hơn và nghỉ một nhịp sau mỗi ý chính.' :
                                    speakingAnalytics.paceLabel === 'slow' ? 'Thử nói liền từng cụm từ thay vì dừng sau mỗi từ.' :
                                    speakingAnalytics.coverageLabel === 'exceeds_target' ? 'Nêu ý chính trước, sau đó chọn một ví dụ ngắn để minh họa.' :
                                    'Nghe lại một câu, sau đó diễn đạt cùng ý bằng cách dùng từ khác.'}</div>
                            </div>}
                            {lowConfidenceWords.length > 0 && <div>
                                <Text strong>Từ nên nghe lại</Text>
                                <Paragraph>Máy chưa nghe rõ những từ này. Bạn có thể đối chiếu với bản ghi trước khi luyện lại.</Paragraph>
                                <Space wrap>{lowConfidenceWords.map((word, index) =>
                                    <Tag key={index}>{word.word}{word.start != null && ` · ${word.start.toFixed(1)} giây`}</Tag>)}</Space>
                            </div>}
                        </>}
                    </Flex>
                )}

                {answer?.answerText && answer.answerText !== answer.transcriptText ? (
                    <Card size="small" style={{ borderRadius: 16, background: '#f8fafc' }}>
                        <Text strong style={{ display: 'block', marginBottom: 6 }}>
                            Ghi chú của bạn
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{answer.answerText}</Paragraph>
                    </Card>
                ) : null}

                {answer?.transcriptText ? (
                    <Card size="small" style={{ borderRadius: 16, background: '#eefbf3' }}>
                        <Text strong style={{ display: 'block', marginBottom: 6 }}>
                            Lời nói được nhận diện tự động
                        </Text>
                        <Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{answer.transcriptText}</Paragraph>
                    </Card>
                ) : null}

                {(answer?.feedbacks?.length ?? 0) > 0 ? (
                    <Space direction="vertical" size={10} style={{ width: '100%' }}>
                        <Text strong>Nhận xét theo từng tiêu chí</Text>
                        {answer!.feedbacks!.map((feedback) => (
                            <div key={`${entry.question.id}-${feedback.criteria}`} style={{ paddingBlock: 14, borderTop: '1px solid #e4ebf5' }}>
                                <Space direction="vertical" size={6} style={{ width: '100%' }}>
                                    <Space wrap>
                                        <Text strong>{criteriaNameMap[feedback.criteria] || feedback.criteria}</Text>
                                        <Tag color="blue">{feedback.bandScore.toFixed(1)} / 9</Tag>
                                    </Space>
                                    {feedback.comment ? <Paragraph style={{ margin: 0 }}>{feedback.comment}</Paragraph> : null}
                                    {(feedback.evidence?.length ?? 0) > 0 ? (
                                        <Space wrap size={[4, 4]}>
                                            {feedback.evidence!
                                                .map((item) => {
                                                    const formatted = formatEvidenceItem(item);
                                                    if (!formatted) return null;
                                                    return (
                                                        <Tag
                                                            key={`${entry.question.id}-${feedback.criteria}-${item}`}
                                                            style={{ maxWidth: '100%', whiteSpace: 'normal', borderRadius: 6 }}
                                                        >
                                                            {formatted}
                                                        </Tag>
                                                    );
                                                })
                                                .filter(Boolean)}
                                        </Space>
                                    ) : null}
                                    {feedback.improvements ? (
                                        <Paragraph style={{ margin: 0, color: '#475569' }}>
                                            Gợi ý: {feedback.improvements}
                                        </Paragraph>
                                    ) : null}
                                </Space>
                            </div>
                        ))}
                    </Space>
                ) : null}
            </Space>
        </Card>
    );
};

