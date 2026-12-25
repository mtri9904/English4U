import type { PracticeSessionDto, PracticeSessionSpeakingAnalyticsDto } from '../../types/session.types';

export const formatSeconds = (value?: number | null) => {
    if (value == null) {
        return 'Không giới hạn';
    }

    const total = Math.max(0, value);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

export const statusColorMap: Record<string, string> = {
    NotStarted: 'default',
    InProgress: 'processing',
    Submitted: 'warning',
    Completed: 'success',
    Abandoned: 'error',
};

export const speakingPaceLabelMap: Record<NonNullable<PracticeSessionSpeakingAnalyticsDto['paceLabel']>, string> = {
    insufficient_data: 'Chưa đo được tốc độ',
    slow: 'Nói chậm',
    balanced: 'Vừa phải',
    fast: 'Nói nhanh',
    very_fast: 'Nói rất nhanh',
};

export const speakingCoverageLabelMap: Record<NonNullable<PracticeSessionSpeakingAnalyticsDto['coverageLabel']>, string> = {
    insufficient_data: 'Chưa đủ dữ liệu độ dài',
    too_short: 'Câu trả lời quá ngắn',
    on_target: 'Độ dài đạt mục tiêu',
    exceeds_target: 'Thời lượng vượt mục tiêu',
};

export const getAnalyticsTagColor = (label?: string | null) => {
    switch (label) {
        case 'balanced':
        case 'on_target':
            return 'success';
        case 'fast':
            return 'processing';
        case 'slow':
        case 'too_short':
        case 'very_fast':
        case 'exceeds_target':
            return 'warning';
        default:
            return 'default';
    }
};

export const formatPercent = (value?: number | null) => (
    value == null ? '—' : `${Math.round(value * 100)}%`
);

export const getAudioQualityColor = (label?: string | null) => {
    switch (label) {
        case 'usable':
            return 'success';
        case 'usable_with_warnings':
            return 'warning';
        case 'technical_low_confidence':
        case 'empty':
            return 'error';
        default:
            return 'default';
    }
};

export const audioQualityLabelMap: Record<string, string> = {
    usable: 'Âm thanh tốt',
    usable_with_warnings: 'Có thể khó nghe',
    technical_low_confidence: 'Không rõ tiếng',
    empty: 'Không phát hiện giọng nói',
};

export const criteriaNameMap: Record<string, string> = {
    'Fluency and Coherence': 'Độ trôi chảy và mạch lạc',
    'Grammatical Range and Accuracy': 'Độ đa dạng và chính xác của ngữ pháp',
    'Lexical Resource': 'Vốn từ vựng',
    'Pronunciation': 'Phát âm',
};

export const formatEvidenceItem = (item: string): string | null => {
    const [key, value] = item.split('=').map(part => part.trim());
    if (!value || !/^\d+$/.test(value)) return null;
    const labels: Record<string, string> = {
        connector_count: 'Số từ nối',
        modal_verbs: 'Số động từ khuyết thiếu',
        sentence_units: 'Số câu nhận diện được',
    };
    return labels[key] ? `${labels[key]}: ${value}` : null;
};

export const getLowConfidenceWords = (speakingAnalytics?: PracticeSessionSpeakingAnalyticsDto | null) => (
    (speakingAnalytics?.wordTimestamps ?? [])
        .filter((word) => word.probability != null && word.probability < 0.65)
        .slice(0, 8)
);

export interface SpeakingPromptEntry {
    sectionTitle: string | null;
    partId: string;
    partNumber?: number | null;
    partDescription?: string | null;
    question: any;
    promptIndex: number;
}

export const getSpeakingPromptEntries = (session: PracticeSessionDto): SpeakingPromptEntry[] => (
    session.exam.sections.flatMap((section) =>
        section.speakingParts.flatMap((part) =>
            [...part.questions]
                .sort((left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0))
                .map((question, index) => ({
                    sectionTitle: section.title,
                    partId: part.id,
                    partNumber: part.partNumber,
                    partDescription: part.description,
                    question,
                    promptIndex: index + 1,
                })),
        ),
    )
);

