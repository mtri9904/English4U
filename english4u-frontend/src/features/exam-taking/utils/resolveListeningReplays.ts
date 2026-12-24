import { parseListeningTranscriptEnvelope } from '@/shared/lib/listeningTranscript';
import type { CopilotReplayAction } from '../types/copilot.types';
import type { PracticeSessionListeningPartDto } from '../types/session.types';
import { createListeningReplayAction, getListeningReplayScopeBounds } from './reviewCopilotReplayScope.utils';

// Only use the session's audio and transcript. Never seek from text in the reply.
export function resolveListeningReplays(
    evidence: unknown,
    parts: PracticeSessionListeningPartDto[],
): CopilotReplayAction[] {
    if (!Array.isArray(evidence)) return [];
    const clips: CopilotReplayAction[] = [];
    for (const item of evidence) {
        if (!item || !Number.isInteger(item.QuestionNumber)) continue;
        const { QuestionNumber: number, PartId, SegmentIds: ids, Start, End } = item;
        const part = parts.find(p => p.id === PartId && p.questionGroups.some(g =>
            g.questions.some(q => q.questionNumber === number)));
        const audioUrl = part?.audioUrl?.trim();
        if (!part || !audioUrl || !Array.isArray(ids) || !ids.length || ids.length > 8 ||
            ids.some((id, i) => !Number.isInteger(id) || id < 1 || id !== ids[0] + i)) continue;
        const { segments } = parseListeningTranscriptEnvelope(part.transcriptData);
        const lines = segments.slice(ids[0] - 1, ids[ids.length - 1]);
        if (lines.length !== ids.length || lines[0].startTime !== Start ||
            lines[lines.length - 1].endTime !== End || End == null || End <= Start) continue;
        const scope = getListeningReplayScopeBounds(segments, number);
        if (scope && (Start < scope.startSecond || End > scope.endSecond)) continue;
        clips.push(createListeningReplayAction({
            questionNumber: number, audioUrl, answerStartSecond: Start, answerEndSecond: End,
            replayStartLimitSecond: scope?.startSecond, replayEndLimitSecond: scope?.endSecond,
            transcriptSnippet: lines.map(s => s.text).join(' '), matchType: 'transcript',
        }));
    }
    return clips;
}
