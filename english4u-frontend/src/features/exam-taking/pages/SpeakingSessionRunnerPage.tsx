import { SpeakingRecordingTimer } from '../components/speaking/SpeakingRecordingTimer';
import { isSpeakingPractice } from '../utils/speakingAttemptMode';
import { isAxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { Button, Card, Col, Empty, Row, Space } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { isSpeakingSkill } from '../utils/sessionRouting.utils';
import { getNextPromptQuestionId } from '../utils/speakingSession.utils';
import { SpeakingAvatarCanvas } from '../components/speaking/SpeakingAvatarCanvas';
import { speakingRunnerStyles } from '../styles/speakingRunner.styles';
import { SpeakingRunnerToolbar } from '../components/speaking/SpeakingRunnerToolbar';
import { SpeakingPromptSidebar } from '../components/speaking/SpeakingPromptSidebar';
import { SpeakingPromptDetailsCard } from '../components/speaking/SpeakingPromptDetailsCard';
import { SpeakingResponseControls } from '../components/speaking/SpeakingResponseControls';
import { SpeakingTranscriptAndAnalytics } from '../components/speaking/SpeakingTranscriptAndAnalytics';
import { useSpeakingSessionRunner } from '../hooks/useSpeakingSessionRunner';

export const ClientSpeakingSessionPage = () => {
    const navigate = useNavigate();
    const { sessionId = '' } = useParams();
    const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

    useEffect(() => {
        setHeaderSlot(document.getElementById('client-page-header-slot'));
    }, []);

    const {
        session,
        isLoading,
        error,
        promptEntries,
        activePrompt,
        activeQuestionId,
        leaveQuestion, draft, isSavingDraft,
        lockedPart2QuestionIds,
        uploadingQuestionIds,
        hasPromptResponse,
        hasResolvedTranscriptOrAnalytics,
        setCueCardDrafts,
        timerText,
        isTransitioning,
        nextSeconds,
        handleNextTransition,
        audioLevel,
        promptAudioLevel,
        elapsedSeconds,
        isRecording,
        isPromptPlaying,
        isPreparingPromptPlayback,
        promptPlaybackQuestionId,
        activeViseme,
        stopPromptPlayback,
        handleReplayPrompt,
        handleBeginResponseTurn,
        handleStopRecording,
        systemCheckReady,
        startingMic,
        isUploadingActivePrompt,
        isExaminerLeadingActivePrompt,
        isPreparationBlockingRecording,
        isPreparationReadyToRecord,
        preparationLimitSeconds,
        hasPreparationStarted,
        preparationRemainingSeconds,
        activeCueCardPoints,
        activeCueCardDraft,
        activeTranscriptText,
        activeSpeakingAnalytics,
        activeSavedAnswer,
    } = useSpeakingSessionRunner(sessionId);

    if (isLoading) {
        return <PageLoadingState type="spin" tip="Đang tải phiên thi Speaking..." />;
    }

    if (!session) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(75vh)', width: '100%' }}>
                <PageErrorState
                    title={isAxiosError(error) && error.response?.status === 404
                        ? 'Không tìm thấy phiên làm bài' : 'Chưa tải được phiên làm bài'}
                    backUrl="/app/my-exams"
                    backText="Quay về Bài thi của tôi"
                />
            </div>
        );
    }

    if (!isSpeakingSkill(session.skillType) || promptEntries.length === 0 || !activePrompt) {
        return (
            <Card style={{ borderRadius: 24, textAlign: 'center' }}>
                <Empty
                    description="Session này không phải speaking runner hoặc chưa có prompt speaking."
                    image={APP_EMPTY_IMAGE}
                    imageStyle={{ height: 88 }}
                >
                    <Button type="primary" onClick={() => navigate('/app/my-exams')}>
                        Quay về bài thi của tôi
                    </Button>
                </Empty>
            </Card>
        );
    }

    const practice = isSpeakingPractice(sessionId);
    const nextId = getNextPromptQuestionId(promptEntries, activeQuestionId);

    return (
        <>
            <SpeakingRunnerToolbar
                headerSlot={headerSlot}
                examTitle={session.examTitle}
                skillType={session.skillType}
                activePartNumber={activePrompt.partNumber}
                timerText={timerText}
                onBack={() => navigate('/app/my-exams')}
                onSubmitClick={() => void leaveQuestion()}
            />

            <div style={{ width: '100%', padding: '8px 8px 46px' }}>
                <style>{speakingRunnerStyles}</style>

                <Space direction="vertical" size={20} style={{ width: '100%' }}>
                    <Row gutter={[16, 16]} className="speaking-runner-main-grid">
                        <SpeakingPromptSidebar
                            practice={practice}
                            promptEntries={promptEntries}
                            activeQuestionId={activeQuestionId}
                            lockedPart2QuestionIds={lockedPart2QuestionIds}
                            uploadingQuestionIds={uploadingQuestionIds}
                            hasPromptResponse={hasPromptResponse}
                            hasResolvedTranscriptOrAnalytics={hasResolvedTranscriptOrAnalytics}
                            isRecording={isRecording}
                            isPreparingPromptPlayback={isPreparingPromptPlayback}
                            isPromptPlaying={isPromptPlaying}
                            hasQueuedAutoRecording={isExaminerLeadingActivePrompt}
                            isTransitioning={isTransitioning}
                            onSelectPrompt={(qId) => qId !== activeQuestionId && void leaveQuestion(qId)}
                        />

                        <Col xs={24} xl={16}>
                            <Space direction="vertical" size={16} className="speaking-runner-right-stack">
                                <Card className="speaking-room">
                                    <div className="speaking-room-head">
                                        <strong>Part {activePrompt.partNumber} · Câu {activePrompt.promptIndex}</strong>
                                        <span>{practice ? 'Luyện tập' : 'Thi thử'}</span>
                                    </div>
                                    <SpeakingAvatarCanvas
                                        microphoneLevel={audioLevel}
                                        promptAudioLevel={promptAudioLevel}
                                        isPromptPlaying={isPromptPlaying && (promptPlaybackQuestionId === activeQuestionId || promptPlaybackQuestionId === 'transition')}
                                        isRecording={isRecording}
                                        activeViseme={activeViseme}
                                    />
                                    <Space direction="vertical" size={16} style={{ width: '100%' }}>
                                        <SpeakingPromptDetailsCard
                                            practice={practice}
                                            startingMic={startingMic}
                                            systemCheckReady={systemCheckReady}
                                            isRecording={isRecording}
                                            isTransitioning={isTransitioning}
                                            activePrompt={activePrompt}
                                            preparationLimitSeconds={preparationLimitSeconds}
                                            hasPreparationStarted={hasPreparationStarted}
                                            preparationRemainingSeconds={preparationRemainingSeconds}
                                            activeCueCardPoints={activeCueCardPoints}
                                            activeCueCardDraft={activeCueCardDraft}
                                            onDraftChange={(val) =>
                                                setCueCardDrafts((current) => ({
                                                    ...current,
                                                    [activePrompt.partId]: val,
                                                }))
                                            }
                                        />

                                        {isRecording && (
                                            <SpeakingRecordingTimer
                                                part={activePrompt.partNumber}
                                                hasCueCard={activeCueCardPoints.length > 0}
                                                elapsed={elapsedSeconds}
                                            />
                                        )}
                                        <SpeakingResponseControls
                                            isTransitioning={isTransitioning}
                                            nextSeconds={nextSeconds}
                                            hasNextPrompt={!!nextId}
                                            practice={practice}
                                            draftUrl={draft?.previewUrl}
                                            savedUrl={activeSavedAnswer?.audioUrl}
                                            saving={isSavingDraft}
                                            onConfirm={() => void leaveQuestion(nextId)}
                                            handleNextTransition={handleNextTransition}
                                            isPreparingPromptPlayback={isPreparingPromptPlayback}
                                            promptPlaybackQuestionId={promptPlaybackQuestionId}
                                            activeQuestionId={activeQuestionId}
                                            isRecording={isRecording}
                                            isPromptPlaying={isPromptPlaying}
                                            isExaminerLeadingActivePrompt={isExaminerLeadingActivePrompt}
                                            systemCheckReady={systemCheckReady}
                                            startingMic={startingMic}
                                            isUploadingActivePrompt={isUploadingActivePrompt}
                                            isPreparationBlockingRecording={isPreparationBlockingRecording}
                                            isPreparationReadyToRecord={isPreparationReadyToRecord}
                                            preparationLimitSeconds={preparationLimitSeconds}
                                            hasPreparationStarted={hasPreparationStarted}
                                            preparationRemainingSeconds={preparationRemainingSeconds}
                                            onReplayPrompt={() => void handleReplayPrompt(activePrompt)}
                                            onStopPromptPlayback={stopPromptPlayback}
                                            onStopRecording={() => void handleStopRecording()}
                                            onBeginResponseTurn={() => void handleBeginResponseTurn()}
                                        />

                                        {!draft && <SpeakingTranscriptAndAnalytics
                                            isExaminerLeadingActivePrompt={isExaminerLeadingActivePrompt}
                                            isUploadingActivePrompt={isUploadingActivePrompt}
                                            activeTranscriptText={activeTranscriptText}
                                            activeSpeakingAnalytics={activeSpeakingAnalytics}
                                            activeSavedAnswer={activeSavedAnswer}
                                            activeQuestionId={activeQuestionId}
                                        />}
                                    </Space>
                                </Card>
                            </Space>
                        </Col>
                    </Row>
                </Space>
            </div>
        </>
    );
};

export const SpeakingSessionPage = ClientSpeakingSessionPage;
