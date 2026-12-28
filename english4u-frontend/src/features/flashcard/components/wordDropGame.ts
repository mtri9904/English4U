import type { FlashcardItemDto } from '../types/flashcard.types';

export const modes = [
    ['Dễ', '20 giây · Gợi ý chữ đầu', 20],
    ['Vừa', '12 giây · Một thẻ', 12],
    ['Khó', '8 giây · Hai thẻ', 8],
    ['Sinh tồn', 'Hai thẻ · Nhanh dần đến khi hết mạng', 14],
] as const;

export function answer(word: string) {
    return word.trim().replace(/[‘’]/g, "'").replace(/\s+/g, ' ').toLowerCase();
}

export function shuffle(cards: FlashcardItemDto[]) {
    const copy = [...cards];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

type Drop = { card: FlashcardItemDto; lane: number; left: number; duration: number };
type Event = { type: 'tick'; seconds: number } | { type: 'type'; value: string }
    | { type: 'pause'; paused: boolean } | { type: 'select'; lane: number };

export function startGame(cards: FlashcardItemDto[], mode: number) {
    const duration = modes[mode][2];
    return {
        cards, mode, score: 0, combo: 0, best: 0, lives: 3, done: 0,
        typed: '', target: 0, paused: false, missed: [] as FlashcardItemDto[],
        drops: cards.slice(0, mode >= 2 ? 2 : 1).map((card, lane): Drop =>
            ({ card, lane, duration, left: duration * (1 + lane * .5) })),
        result: null as null | { correct: boolean; word: string; points: number },
        wait: 0,
    };
}
type Game = ReturnType<typeof startGame>;

function finish(state: Game, drop: Drop, correct: boolean): Game {
    const lives = state.lives - Number(!correct);
    const combo = correct ? state.combo + 1 : 0;
    const points = correct ? 100 + Math.min(combo - 1, 10) * 10 : 0;
    const done = state.done + 1;
    const drops = state.drops.filter(d => d !== drop).map(d => ({ ...d, left: Math.min(d.left, d.duration) }));
    const next = done + drops.length;
    const survival = state.mode === 3;
    if (lives && (survival || next < state.cards.length)) {
        const duration = survival ? Math.max(5, 14 - Math.floor(done / 3)) : modes[state.mode][2];
        const index = next % state.cards.length;
        const candidate = state.cards[index];
        const other = drops[0];
        const card = survival && other && answer(other.card.word) === answer(candidate.word)
            ? state.cards.find(c => answer(c.word) !== answer(other.card.word)) ?? candidate
            : candidate;
        const left = other ? Math.max(duration, other.left + duration / 3) : duration;
        drops.push({ lane: drop.lane, card, left, duration });
    }
    const first = drops.reduce<Drop | undefined>((a,b) => !a || b.left < a.left ? b : a, undefined);
    const preserve = state.target !== drop.lane;
    return {
        ...state, lives, combo, done, best: Math.max(state.best, combo), score: state.score + points,
        drops: lives ? drops : [], target: preserve ? state.target : first?.lane ?? 0,
        typed: preserve ? state.typed : '', wait: correct ? .65 : 1.6,
        result: { correct, word: drop.card.word, points },
        missed: correct ? state.missed : [...state.missed, drop.card],
    };
}

export function gameReducer(state: Game, event: Event): Game {
    if (event.type === 'pause') return { ...state, paused: event.paused };
    if (state.paused) return state;
    if (event.type === 'tick') {
        if (state.wait > 0) {
            const wait = Math.max(0, state.wait - event.seconds);
            return { ...state, wait, result: wait ? state.result : null };
        }
        const drops = state.drops.map(d => ({ ...d, left: d.left - event.seconds }));
        const expired = drops.find(d => d.left <= 0);
        return expired ? finish({ ...state, drops }, expired, false) : { ...state, drops };
    }
    if (state.wait) return state;
    if (event.type === 'select') return event.lane === state.target ? state : { ...state, target: event.lane, typed: '' };
    const typed = event.value;
    let active = state.drops.find(d => d.lane === state.target);
    if (!active) return state;
    if (!state.typed && typed && !answer(active.card.word).startsWith(answer(typed))) {
        active = state.drops.find(d => d.left <= d.duration && answer(d.card.word).startsWith(answer(typed))) ?? active;
    }
    const updated = { ...state, typed, target: active.lane };
    return answer(typed) === answer(active.card.word) ? finish(updated, active, true) : updated;
}
