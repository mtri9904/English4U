import type { CopilotReplayAction } from '../types/copilot.types';
import { formatTranscriptRangeLabel } from '@/shared/lib/listeningTranscript';
import { parseQuestionRangeFromListeningTranscriptSegment } from './reviewCopilotSelectionIntent.utils';

export const LISTENING_REPLAY_PREROLL_SECONDS = 10;
export const LISTENING_REPLAY_POSTROLL_SECONDS = 5;

export const detectListeningReplayScopes = (segments: Array<{ text: string }>) => {
    const maxSegmentIndex = Math.max(segments.length - 1, 0);
    const events: Array<{
        firstSegmentIndex: number;
        lastSegmentIndex: number;
        startQuestion: number;
        endQuestion: number;
    }> = [];

    segments.forEach((segment, index) => {
        let eventSegmentIndex = index;
        let questionRange = parseQuestionRangeFromListeningTranscriptSegment(segment.text);
        if (!questionRange && segments[index + 1]) {
            questionRange = parseQuestionRangeFromListeningTranscriptSegment(
                `${segment.text ?? ''} ${segments[index + 1].text ?? ''}`,
            );
            eventSegmentIndex = index + 1;
        }

        if (!questionRange) {
            return;
        }

        const previousEvent = events[events.length - 1];
        if (previousEvent
            && previousEvent.startQuestion === questionRange.startQuestion
            && previousEvent.endQuestion === questionRange.endQuestion) {
            events[events.length - 1] = {
                firstSegmentIndex: Math.min(previousEvent.firstSegmentIndex, eventSegmentIndex),
                lastSegmentIndex: Math.max(previousEvent.lastSegmentIndex, eventSegmentIndex),
                startQuestion: questionRange.startQuestion,
                endQuestion: questionRange.endQuestion,
            };
            return;
        }

        events.push({
            firstSegmentIndex: eventSegmentIndex,
            lastSegmentIndex: eventSegmentIndex,
            startQuestion: questionRange.startQuestion,
            endQuestion: questionRange.endQuestion,
        });
    });

    return events.map((event, index) => {
        const nextEvent = events[index + 1];
        const startSegmentIndex = Math.min(event.lastSegmentIndex + 1, maxSegmentIndex);
        const endSegmentIndex = nextEvent
            ? Math.min(nextEvent.firstSegmentIndex - 1, maxSegmentIndex)
            : maxSegmentIndex;

        return {
            startQuestion: event.startQuestion,
            endQuestion: event.endQuestion,
            startSegmentIndex,
            endSegmentIndex,
        };
    });
};

export const findListeningReplayScopeForQuestion = (
    segments: Array<{ text: string }>,
    questionNumber?: number | null,
) => {
    if (questionNumber == null || segments.length === 0) {
        return null;
    }

    return detectListeningReplayScopes(segments)
        .find((scope) => scope.startQuestion <= questionNumber && questionNumber <= scope.endQuestion) ?? null;
};

export const getListeningReplayScopeBounds = (
    segments: Array<{ text: string; startTime: number; endTime?: number | null }>,
    questionNumber?: number | null,
) => {
    const scope = findListeningReplayScopeForQuestion(segments, questionNumber);
    if (!scope || scope.endSegmentIndex < scope.startSegmentIndex) {
        return null;
    }

    const firstSegment = segments[scope.startSegmentIndex];
    const lastSegment = segments[scope.endSegmentIndex];
    if (!firstSegment || !lastSegment) {
        return null;
    }

    return {
        startSecond: firstSegment.startTime,
        endSecond: lastSegment.endTime ?? lastSegment.startTime,
    };
};

export const selectListeningReplayScopeSegments = <T,>({
    segments,
    scope,
    questionNumber,
    maxSegments,
}: {
    segments: T[];
    scope: NonNullable<ReturnType<typeof findListeningReplayScopeForQuestion>>;
    questionNumber: number;
    maxSegments: number;
}) => {
    if (scope.endSegmentIndex < scope.startSegmentIndex) {
        return [];
    }

    const scopeSegments = segments.slice(scope.startSegmentIndex, scope.endSegmentIndex + 1);
    if (scopeSegments.length <= maxSegments) {
        return scopeSegments;
    }

    const questionSpan = Math.max(1, scope.endQuestion - scope.startQuestion);
    const questionRatio = Math.max(0, Math.min(1, (questionNumber - scope.startQuestion) / questionSpan));
    const centerIndex = Math.round(questionRatio * (scopeSegments.length - 1));
    const halfWindow = Math.floor(maxSegments / 2);
    const startIndex = Math.min(
        Math.max(0, centerIndex - halfWindow),
        Math.max(0, scopeSegments.length - maxSegments),
    );

    return scopeSegments.slice(startIndex, startIndex + maxSegments);
};

export const createListeningReplayAction = ({
    audioUrl,
    answerStartSecond,
    answerEndSecond,
    replayStartLimitSecond,
    replayEndLimitSecond,
    transcriptSnippet,
    questionNumber,
    matchType = 'exact',
}: {
    audioUrl: string;
    answerStartSecond: number;
    answerEndSecond?: number | null;
    replayStartLimitSecond?: number | null;
    replayEndLimitSecond?: number | null;
    transcriptSnippet?: string | null;
    questionNumber?: number | null;
    matchType?: 'exact' | 'scope' | 'transcript';
}): CopilotReplayAction => {
    const playAtSecond = Math.max(
        replayStartLimitSecond ?? 0,
        answerStartSecond - LISTENING_REPLAY_PREROLL_SECONDS,
    );
    const unclippedReplayEndSecond = answerEndSecond != null
        ? answerEndSecond + LISTENING_REPLAY_POSTROLL_SECONDS
        : null;
    const replayEndSecond = unclippedReplayEndSecond != null && replayEndLimitSecond != null
        ? Math.min(unclippedReplayEndSecond, replayEndLimitSecond)
        : unclippedReplayEndSecond;
    const answerTimestampLabel = formatTranscriptRangeLabel(answerStartSecond, answerEndSecond);
    const timestampLabel = formatTranscriptRangeLabel(playAtSecond, replayEndSecond);

    return {
        audioUrl,
        playAtSecond,
        endAtSecond: replayEndSecond,
        timestampLabel,
        answerTimestampLabel,
        transcriptSnippet,
        questionNumber: questionNumber ?? null,
        matchType,
    };
};
