import { CueCardText } from '@/shared/CueCardText';
import React from 'react';
import { Alert, Card, Input, Space, Typography } from 'antd';
import type { SpeakingPromptEntry } from '../../utils/speakingSession.utils';

const { Paragraph, Text, Title } = Typography;
const { TextArea } = Input;

interface SpeakingPromptDetailsCardProps {
    practice: boolean;
    startingMic: boolean;
    systemCheckReady: boolean;
    isRecording: boolean;
    isTransitioning: boolean;
    activePrompt: SpeakingPromptEntry;
    preparationLimitSeconds: number;
    hasPreparationStarted: boolean;
    preparationRemainingSeconds: number;
    activeCueCardPoints: string[];
    activeCueCardDraft: string;
    onDraftChange: (value: string) => void;
}

export const SpeakingPromptDetailsCard: React.FC<SpeakingPromptDetailsCardProps> = ({
    practice, startingMic, systemCheckReady, isRecording, isTransitioning,
    activePrompt,
    preparationLimitSeconds,
    hasPreparationStarted,
    preparationRemainingSeconds,
    activeCueCardPoints,
    activeCueCardDraft,
    onDraftChange,
}) => {
    const showCueCard = activePrompt.partNumber === 2 &&
        (preparationLimitSeconds > 0 || activeCueCardPoints.length > 0);
    return (
        <div className="flex flex-col gap-4">
            {practice && !showCueCard && (
                <div>
                    <Title level={4} style={{ margin: 0 }}>{activePrompt.question.content}</Title>
                    {activePrompt.partDescription && <Paragraph style={{ margin: 0 }}>{activePrompt.partDescription}</Paragraph>}
                </div>
            )}
            {!systemCheckReady && (
                <Alert type="warning" showIcon message="Chưa truy cập được micro"
                    description="Kiểm tra quyền micro của trang trong trình duyệt rồi thử lại." />
            )}
            {startingMic && !isRecording && <Alert type="info" showIcon message="Đang mở micro…" />}
            {!practice && preparationLimitSeconds > 0 && !isRecording && !startingMic && !isTransitioning &&
                (!hasPreparationStarted || preparationRemainingSeconds > 0) && (
                <Alert
                    type="info"
                    showIcon
                    message="Chuẩn bị Part 2"
                    description={hasPreparationStarted
                        ? `Bạn còn ${preparationRemainingSeconds} giây để ghi nháp. Hết giờ, micro sẽ tự bật.`
                        : `Sau khi James đọc xong, bạn có ${preparationLimitSeconds} giây chuẩn bị trước khi micro tự bật.`}
                />
            )}

            {(showCueCard || (practice && activeCueCardPoints.length > 0)) && (
                <Card size="small" style={{ borderRadius: 16, background: '#f8fafc' }}>
                    <Space direction="vertical" size={8} style={{ width: '100%' }}>
                        <Text strong className="text-blue-700!">Cue Card</Text>
                        {showCueCard && <Title level={4} style={{ margin: 0 }}>{activePrompt.question.content}</Title>}
                        {showCueCard && practice && activePrompt.partDescription && (
                            <Paragraph style={{ margin: 0 }}>{activePrompt.partDescription}</Paragraph>
                        )}
                        {activeCueCardPoints.length > 0 && <CueCardText text={activePrompt.question.cueCardPoints ?? ''} />}
                    </Space>
                </Card>
            )}

            {activePrompt.partNumber === 2 ? (
                <div>
                    <Text strong style={{ display: 'block', marginBottom: 8 }}>
                        Ghi chú Part 2
                    </Text>
                    <TextArea
                        rows={3}
                        value={activeCueCardDraft}
                        onChange={(event) => onDraftChange(event.target.value)}
                        placeholder="Gõ nhanh từ khóa, ý chính hoặc ví dụ muốn triển khai trong 2 phút nói."
                    />
                </div>
            ) : null}
        </div>
    );
};

