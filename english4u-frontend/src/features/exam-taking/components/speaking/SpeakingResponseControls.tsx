import React from 'react';
import { Button, Space } from 'antd';
import {
    ArrowRightOutlined,
    CheckCircleOutlined,
    PauseCircleOutlined,
    PlayCircleOutlined,
    SoundOutlined,
} from '@ant-design/icons';

interface SpeakingResponseControlsProps {
    isTransitioning: boolean;
    nextSeconds: number;
    hasNextPrompt: boolean;
    practice: boolean;
    draftUrl?: string;
    savedUrl?: string | null;
    saving: boolean;
    onConfirm: () => void;
    handleNextTransition: () => void;
    isPreparingPromptPlayback: boolean;
    promptPlaybackQuestionId: string | null;
    activeQuestionId: string;
    isRecording: boolean;
    isPromptPlaying: boolean;
    isExaminerLeadingActivePrompt: boolean;
    systemCheckReady: boolean;
    startingMic: boolean;
    isUploadingActivePrompt: boolean;
    isPreparationBlockingRecording: boolean;
    isPreparationReadyToRecord: boolean;
    preparationLimitSeconds: number;
    hasPreparationStarted: boolean;
    preparationRemainingSeconds: number;
    onReplayPrompt: () => void;
    onStopPromptPlayback: () => void;
    onStopRecording: () => void;
    onBeginResponseTurn: () => void;
}

export const SpeakingResponseControls: React.FC<SpeakingResponseControlsProps> = ({
    isTransitioning,
    nextSeconds,
    hasNextPrompt, practice, draftUrl, savedUrl, saving, onConfirm,
    handleNextTransition,
    isPreparingPromptPlayback,
    promptPlaybackQuestionId,
    activeQuestionId,
    isRecording,
    isPromptPlaying,
    isExaminerLeadingActivePrompt,
    systemCheckReady,
    startingMic,
    isUploadingActivePrompt,
    isPreparationBlockingRecording,
    isPreparationReadyToRecord,
    preparationLimitSeconds,
    hasPreparationStarted,
    preparationRemainingSeconds,
    onReplayPrompt,
    onStopPromptPlayback,
    onStopRecording,
    onBeginResponseTurn,
}) => {
    if (practice) {
        const recordingUrl = draftUrl || savedUrl;
        const playing = isPromptPlaying || isPreparingPromptPlayback;
        return (
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
                {recordingUrl && !isRecording && !startingMic && !playing && (
                    <div>
                        <strong>{draftUrl ? 'Bản ghi nháp' : 'Bản ghi đã lưu'}</strong>
                        <audio key={recordingUrl} aria-label="Nghe lại câu trả lời" controls preload="none" src={recordingUrl}
                            style={{ display: 'block', width: '100%', marginBlock: 8 }} />
                        {draftUrl && <span>Chỉ bản ghi mới nhất được lưu khi chuyển câu hoặc xem lại bài.</span>}
                    </div>
                )}
                <Space wrap className="speaking-actions">
                    <Button icon={<SoundOutlined />} disabled={isRecording || startingMic || saving}
                        loading={isPreparingPromptPlayback}
                        onClick={playing ? onStopPromptPlayback : onReplayPrompt}>
                        {playing ? 'Dừng phát' : 'Nghe câu hỏi'}
                    </Button>
                    <Button type={recordingUrl || isRecording ? 'default' : 'primary'} danger={isRecording}
                        icon={isRecording ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                        loading={startingMic} disabled={playing || saving}
                        onClick={isRecording ? onStopRecording : onBeginResponseTurn}>
                        {isRecording ? 'Dừng ghi âm' : recordingUrl ? 'Ghi âm lại' : 'Bắt đầu ghi âm'}
                    </Button>
                    {recordingUrl && !isRecording && !startingMic && (
                        <Button type="primary" icon={<ArrowRightOutlined />} loading={saving}
                            disabled={playing} onClick={onConfirm}>
                            {hasNextPrompt ? 'Chuyển sang câu tiếp theo' : 'Xem lại trước khi nộp'}
                        </Button>
                    )}
                </Space>
            </Space>
        );
    }

    if (isTransitioning) {
        return hasNextPrompt ? (
            <Button
                type="primary"
                className="speaking-countdown"
                onClick={handleNextTransition}
                aria-label="Chuyển ngay sang câu tiếp theo"
            >
                <span className="speaking-countdown-number" key={nextSeconds}>{nextSeconds}</span>
                <span>Chuyển sang câu tiếp theo</span>
                <ArrowRightOutlined />
            </Button>
        ) : (
            <Button type="primary" size="large" icon={<CheckCircleOutlined />} onClick={handleNextTransition}>
                Xem lại trước khi nộp
            </Button>
        );
    }

    return (
        <Space wrap className="speaking-actions">
            <Button
                icon={<SoundOutlined />}
                loading={isPreparingPromptPlayback && promptPlaybackQuestionId === activeQuestionId}
                disabled={isRecording || startingMic || isExaminerLeadingActivePrompt}
                onClick={() => {
                    if (isPromptPlaying && promptPlaybackQuestionId === activeQuestionId) {
                        onStopPromptPlayback();
                        return;
                    }

                    onReplayPrompt();
                }}
            >
                {isPromptPlaying && promptPlaybackQuestionId === activeQuestionId
                    ? 'Dừng phát'
                    : 'Nghe lại'}
            </Button>
            <Button
                type={isRecording ? 'default' : 'primary'}
                danger={isRecording}
                disabled={!isRecording && (startingMic || isPromptPlaying || isPreparingPromptPlayback || isUploadingActivePrompt || isPreparationBlockingRecording)}
                icon={isRecording ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                onClick={() => {
                    if (isRecording) {
                        onStopRecording();
                    } else {
                        onBeginResponseTurn();
                    }
                }}
                loading={isExaminerLeadingActivePrompt && (isPreparingPromptPlayback || isPromptPlaying)}
            >
                {isRecording
                    ? 'Dừng ghi âm'
                    : isPreparationBlockingRecording
                      ? `Chuẩn bị (${preparationRemainingSeconds}s)`
                      : isPreparationReadyToRecord
                        ? (systemCheckReady ? 'Bắt đầu ghi âm' : 'Thử lại micro')
                        : isExaminerLeadingActivePrompt
                          ? 'James đang hỏi...'
                          : preparationLimitSeconds > 0 && !hasPreparationStarted
                            ? 'Nghe đề và chuẩn bị'
                            : 'Nghe và trả lời'}
            </Button>
        </Space>
    );
};

