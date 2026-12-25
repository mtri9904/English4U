import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';
import type { DictationReport, FirstAnswers, Receipt, DictationExercise, DictationGenerateRequest } from '../types/dictation.types';

export const dictationService = {
    progress: () => callApi<DictationReport>('/practice/dictation/progress'),
    save: (id: string, answers: FirstAnswers, finish: boolean) =>
        callApi<Receipt>('/practice/dictation/' + id + '/answers', { answers, finish }, 'post'),
    generateExercise: async (request: DictationGenerateRequest): Promise<DictationExercise> => {
        return callApi<DictationExercise>(
            ApiRouters.PRACTICE.DICTATION_GENERATE,
            request,
            'post'
        );
    },
};

