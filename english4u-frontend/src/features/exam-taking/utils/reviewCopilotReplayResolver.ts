import type { CopilotFocusPayload, ReviewCopilotContext } from '../types/copilot.types';
import type {
    PracticeSessionAnswerDto,
    PracticeSessionListeningPartDto,
    PracticeSessionReadingPassageDto,
} from '../types/session.types';
import {
    findListeningQuestionFocusPayload,
    findReadingQuestionFocusPayload,
} from './reviewCopilotContext.utils';
import {
    extractReferencedQuestionNumber,
    extractReferencedQuestionNumbers,
    inferListeningQuestionNumberFromContextText,
    mergeCopilotImages,
} from './reviewCopilot.utils';

interface ResolveEffectiveContextArgs {
    skillType: string;
    userMessage: string;
    copilotContext: ReviewCopilotContext;
    copilotSelectedText: string;
    listeningParts: PracticeSessionListeningPartDto[];
    readingPassages: PracticeSessionReadingPassageDto[];
    answerMap: Record<string, string>;
    reviewAnswerMap: Record<string, PracticeSessionAnswerDto>;
}

export const resolveEffectiveContextForMessage = ({
    skillType,
    userMessage,
    copilotContext,
    copilotSelectedText,
    listeningParts,
    readingPassages,
    answerMap,
    reviewAnswerMap,
}: ResolveEffectiveContextArgs): ReviewCopilotContext => {
    if (skillType === 'LISTENING') {
        const referencedQuestionNumber = extractReferencedQuestionNumber(
            userMessage,
            copilotContext.focusedQuestionNumber,
        )
            ?? inferListeningQuestionNumberFromContextText({
                parts: listeningParts,
                text: copilotSelectedText,
            })
            ?? inferListeningQuestionNumberFromContextText({
                parts: listeningParts,
                text: userMessage,
            });

        if (referencedQuestionNumber == null) {
            return copilotContext;
        }

        const listeningQuestionFocus = findListeningQuestionFocusPayload({
            parts: listeningParts,
            questionNumber: referencedQuestionNumber,
            answerMap,
            reviewAnswerMap,
        });

        if (!listeningQuestionFocus) {
            return copilotContext;
        }

        return {
            ...copilotContext,
            currentFocusLabel: listeningQuestionFocus.label,
            currentFocusText: listeningQuestionFocus.text,
            focusedQuestionNumber: listeningQuestionFocus.questionNumber ?? referencedQuestionNumber,
            contextImages: mergeCopilotImages(copilotContext.contextImages, listeningQuestionFocus.images),
        };
    }

    if (skillType === 'READING') {
        const referencedQuestionNumbers = extractReferencedQuestionNumbers(
            userMessage,
            copilotContext.focusedQuestionNumber,
        );

        if (referencedQuestionNumbers.length === 0) {
            return copilotContext;
        }

        const readingQuestionFocuses = referencedQuestionNumbers
            .map((questionNumber) => findReadingQuestionFocusPayload({
                passages: readingPassages,
                questionNumber,
                answerMap,
                reviewAnswerMap,
            }))
            .filter((focus): focus is CopilotFocusPayload => !!focus);

        if (readingQuestionFocuses.length === 0) {
            return copilotContext;
        }

        const firstFocus = readingQuestionFocuses[0];
        const focusLabel = readingQuestionFocuses.length === 1
            ? firstFocus.label
            : `Câu ${referencedQuestionNumbers.join(', ')}`;
        const focusText = readingQuestionFocuses.length === 1
            ? firstFocus.text
            : readingQuestionFocuses
                .map((focus) => `=== ${focus.label} ===\n${focus.text}`)
                .join('\n\n');

        return {
            ...copilotContext,
            currentFocusLabel: focusLabel,
            currentFocusText: focusText,
            focusedQuestionNumber: readingQuestionFocuses.length === 1
                ? firstFocus.questionNumber ?? referencedQuestionNumbers[0]
                : null,
            contextImages: mergeCopilotImages(copilotContext.contextImages, ...readingQuestionFocuses.map((focus) => focus.images)),
        };
    }

    return copilotContext;
};
