import type { PagedResult } from '@/types/api.types';
import { callApi } from '@/apis/handleApi';
import { ApiRouters } from '@/constants/api-routes';
import type { DictationReport, FirstAnswers, Receipt, DictationExercise, DictationGenerateRequest } from '../types/dictation.types';

export const dictationService = {
    progress: () => callApi<Pick<DictationReport, 'progress'>>('/practice/dictation/progress'),
    history: (pageNumber: number) => callApi<PagedResult<DictationReport['history'][number]>>(
        '/practice/dictation/history', { pageNumber, pageSize: 30 }, 'get'),
    mistakes: (pageNumber: number) => callApi<PagedResult<DictationReport['mistakes'][number]> & { corrected: number }>(
        '/practice/dictation/mistakes', { pageNumber, pageSize: 20 }, 'get'),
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

