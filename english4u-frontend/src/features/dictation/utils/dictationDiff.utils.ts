import type { DiffToken, SentenceEvaluation } from '../types/dictation.types';

export const FUNCTION_WORDS = new Set([
    'a', 'an', 'the', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
    'and', 'or', 'but', 'is', 'am', 'are', 'was', 'were', 'it', 'its', 'as', 'that'
]);

export function cleanWord(raw: string): string {
    return raw.trim().toLowerCase().replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}']/gu, '').replace(/^'+|'+$/g, '');
}

export function levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];
    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j] + 1
                );
            }
        }
    }
    return matrix[b.length][a.length];
}

export function evaluateDictation(
    userInput: string,
    targetSentence: string,
    blindSpots: string[] = []
): SentenceEvaluation {
    const blindSpotSet = new Set(
        [...blindSpots, ...Array.from(FUNCTION_WORDS)].map((w) => cleanWord(w))
    );


    const split = (text: string) => text.split(/\s+/).filter(word => cleanWord(word));
    const typed = split(userInput);
    const expected = split(targetSentence);
    const a = typed.map(cleanWord);
    const b = expected.map(cleanWord);
    const m = a.length;
    const n = b.length;

    // Prefer an exact match, then a likely typo, then a replacement over two gaps.
    const gap = 10;
    const replacement = (x: string, y: string) => {
        if (x === y) return 0;
        const length = Math.max(x.length, y.length);
        if (length >= 4 && length <= 40 && Math.abs(x.length - y.length) <= 3 &&
            levenshteinDistance(x, y) <= Math.ceil(length / 3)) return 6;
        return 11;
    };

    // Align suffixes so ties keep the earliest matching occurrence of repeated words.
    const costs = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m; i >= 0; i--) {
        for (let j = n; j >= 0; j--) {
            if (i === m || j === n) {
                costs[i][j] = (m - i + n - j) * gap;
                continue;
            }
            let best = Math.min(
                costs[i + 1][j + 1] + replacement(a[i], b[j]),
                costs[i + 1][j] + gap,
                costs[i][j + 1] + gap
            );
            // Keep a reversed pair together even when one of the words has a typo.
            if (i + 1 < m && j + 1 < n && (a[i] === b[j + 1] || a[i + 1] === b[j]) &&
                replacement(a[i], b[j + 1]) + replacement(a[i + 1], b[j]) <= 6) {
                best = Math.min(best, costs[i + 2][j + 2] + 14);
            }
            costs[i][j] = best;
        }
    }

    const tokens: DiffToken[] = [];
    let extras = 0;
    let i = 0;
    let j = 0;
    while (i < m || j < n) {
        const id = i + '-' + j;
        const cost = costs[i][j];
        if (i < m && j < n && cost === costs[i + 1][j + 1] + replacement(a[i], b[j])) {
            const status = a[i] === b[j] ? 'correct' : 'incorrect';
            tokens.push({ id, status, word: typed[i++], targetWord: expected[j++] });
        } else if (i < m && cost === costs[i + 1][j] + gap) {
            tokens.push({ id, status: 'extra', word: typed[i++] });
            extras++;
        } else if (j < n && cost === costs[i][j + 1] + gap) {
            const isBlindSpot = blindSpotSet.has(b[j]);
            tokens.push({ id, status: isBlindSpot ? 'blindspot' : 'missing', isBlindSpot,
                word: '', targetWord: expected[j++] });
        } else {
            tokens.push({ id, status: 'incorrect', word: typed.slice(i, i + 2).join(' '),
                targetWord: expected.slice(j, j + 2).join(' ') });
            i += 2;
            j += 2;
        }
    }

    const correctCount = tokens.filter(t => t.status === 'correct').length;
    const incorrectCount = n + extras - correctCount;
    return {
        tokens,
        accuracyPercent: dictationAccuracy(correctCount, incorrectCount),
        isComplete: n > 0 && incorrectCount === 0,
        correctCount,
        incorrectCount,
        blindSpotMissCount: tokens.filter(t => t.status === 'blindspot').length,
        totalTargetWords: n,
    };
}

export function dictationAccuracy(correct: number, incorrect: number) {
    if (!correct) return 0;
    return incorrect ? Math.min(99, Math.round(100 * correct / (correct + incorrect))) : 100;
}
