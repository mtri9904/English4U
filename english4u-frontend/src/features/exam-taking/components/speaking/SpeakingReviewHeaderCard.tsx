import React from 'react';
import { Alert, Button, Card, Flex, Progress, Space, Spin, Typography } from 'antd';
import { AudioOutlined, ArrowLeftOutlined, ReloadOutlined, SendOutlined } from '@ant-design/icons';
import type { PracticeSessionDto, PracticeSessionResultDto } from '../../types/session.types';

import { formatSeconds } from './speakingSessionReview.utils';

const { Paragraph, Title } = Typography;

interface SpeakingReviewHeaderCardProps {
    session: PracticeSessionDto;
    result: PracticeSessionResultDto | null;
    promptCount: number;
    canSubmitNow: boolean;
    submitLoading: boolean;
    isRescoreMode: boolean;
    onSubmit: () => void;
    onBackToRunner: () => void;
    onBackToLibrary: () => void;
}

export const SpeakingReviewHeaderCard: React.FC<SpeakingReviewHeaderCardProps> = ({
    session,
    result,
    promptCount,
    canSubmitNow,
    submitLoading,
    isRescoreMode,
    onSubmit,
    onBackToRunner,
    onBackToLibrary,
}) => {
    const reviewing = session.status === 'InProgress';
    const score = result?.speakingScore;
    const recorded = new Set(session.answers.filter(a => a.speakingQuestionId && a.audioUrl)
        .map(a => a.speakingQuestionId)).size;
    const missing = Math.max(0, promptCount - recorded);
    return (
        <Card styles={{ body: { padding: 0 } }} style={{ borderRadius: 20, overflow: 'hidden', borderColor: '#dce6f4' }}>
            <Flex align="center" gap={24} wrap style={{ padding: 'clamp(18px, 3vw, 34px)', background: '#12366e', color: 'white' }}>
                <Progress type="circle" size={108} strokeWidth={7} strokeColor="#70e2ce" trailColor="#345489"
                    percent={score != null ? score / 9 * 100 : promptCount ? recorded / promptCount * 100 : 0}
                    format={() => <Flex vertical align="center" gap={4} style={{ color: 'white' }}>
                        <strong style={{ fontSize: 27 }}>{score != null ? score.toFixed(1) : `${recorded}/${promptCount}`}</strong>
                        <span style={{ fontSize: 12 }}>{score != null ? (submitLoading ? 'Điểm cũ' : 'Band / 9') : 'Đã ghi âm'}</span>
                    </Flex>} />
                <div style={{ flex: '1 1 260px', minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Space style={{ color: '#bfdbff', fontWeight: 600 }}>
                        <AudioOutlined /> {submitLoading ? 'Đang chấm bài nói' : reviewing ? 'Kiểm tra trước khi nộp' :
                            score != null ? 'Kết quả Speaking' : 'Đã nộp bài'}
                    </Space>
                    <Title level={2} style={{ margin: '6px 0', color: 'white', fontSize: 'clamp(22px, 3vw, 32px)' }}>{session.examTitle}</Title>
                    <span style={{ color: '#deedff' }}>
                        {recorded} câu có bản ghi · {missing} câu chưa ghi âm
                        {reviewing && session.timeRemaining != null && ` · Còn ${formatSeconds(session.timeRemaining)}`}
                    </span>
                </div>
                <Flex wrap gap={10}>
                    <Button type="text" style={{ color: 'white' }} size="large" onClick={onBackToLibrary}>Bài thi của tôi</Button>
                    <Button size="large" loading={submitLoading} style={{ fontWeight: 650, color: '#12366e' }}
                        icon={isRescoreMode ? <ReloadOutlined /> : <SendOutlined />}
                        onClick={onSubmit} disabled={!canSubmitNow}>
                        {isRescoreMode ? 'Chấm lại' : 'Nộp bài'}
                    </Button>
                </Flex>
            </Flex>
            <Flex vertical gap={14} style={{ padding: '16px clamp(16px, 3vw, 32px)' }}>
                {submitLoading ? <Space role="status" size={16}>
                    <Spin />
                    <div><strong>Đang phân tích bản ghi của bạn…</strong>
                    <div>Nhận diện lời nói và chấm từng câu có thể mất vài phút. Bạn chỉ cần nộp một lần.</div></div>
                </Space> : reviewing ? <Flex gap={12} align="center" justify="space-between" wrap>
                    {missing > 0 ? <Alert showIcon type="warning" message={`Còn ${missing} câu chưa có bản ghi. Bạn có thể bổ sung trước khi nộp.`} />
                        : <span>Nghe lại bản ghi để kiểm tra giọng nói trước khi nộp.</span>}
                    <Button icon={<ArrowLeftOutlined />} onClick={onBackToRunner}>Quay lại làm bài</Button>
                </Flex> : score == null ? <span>Bài đã được lưu. Nếu quá trình chấm bị gián đoạn, hãy chọn Chấm lại.</span>
                    : !result?.overallFeedback && <span>Chọn từng câu bên dưới để nghe lại và xem nhận xét.</span>}
                {result?.overallFeedback && <div>
                    <Title level={5}>Nhận xét chung</Title>
                    <Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{result.overallFeedback}</Paragraph>
                </div>}
            </Flex>
        </Card>
    );
};
