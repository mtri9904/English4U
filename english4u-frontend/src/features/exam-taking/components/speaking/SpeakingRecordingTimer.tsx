import { getRecordingLimitSeconds } from '../../utils/speakingSession.utils';

function formatTime(seconds: number) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function suggestedRange(part: number | null, hasCueCard: boolean) {
    if (part === 1) return [20, 30];
    if (part === 2) return hasCueCard ? [60, 120] : [20, 35];
    return part === 3 ? [40, 60] : null;
}

export function SpeakingRecordingTimer({ part, hasCueCard, elapsed }: {
    part: number | null;
    hasCueCard: boolean;
    elapsed: number;
}) {
    const limit = getRecordingLimitSeconds(part);
    const range = suggestedRange(part, hasCueCard);
    const [start, end] = range ?? [0, 0];
    const recorded = Math.min(elapsed, limit);
    const remaining = limit - recorded;
    const percent = (seconds: number) => `${100 * seconds / limit}%`;
    const inRange = !!range && recorded >= start && recorded <= end;
    const ending = remaining <= 10;

    return (
        <section aria-label="Thời gian ghi âm" className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 text-[#102853]">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-rose-500 motion-safe:animate-pulse" />
                    Đang ghi âm
                </strong>
                <span role="timer" className={ending ? 'text-amber-800' : 'text-[#102853]'}>
                    Còn <strong className="ml-1 text-2xl tabular-nums">{formatTime(remaining)}</strong>
                </span>
            </div>
            <div role="progressbar" aria-label="Thời lượng đã ghi" aria-valuemin={0} aria-valuemax={limit}
                aria-valuenow={recorded} aria-valuetext={`${recorded} giây trên ${limit} giây`}
                className="relative h-3 overflow-hidden rounded-full bg-slate-100">
                <div className="absolute inset-y-0 bg-emerald-200" style={{ left: percent(start), width: percent(end - start) }} />
                <div className={`absolute inset-y-0 left-0 rounded-full motion-safe:transition-[width] motion-safe:duration-300 ${ending ? 'bg-amber-500' : inRange ? 'bg-emerald-600' : 'bg-blue-600'}`}
                    style={{ width: percent(recorded) }} />
                {range?.map(mark => (
                    <span key={mark} className="absolute inset-y-0 w-0.5 -translate-x-full bg-emerald-950" style={{ left: percent(mark) }} />
                ))}
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
                {range && <span className={inRange ? 'font-semibold text-emerald-800' : 'text-slate-600'}>
                    {inRange ? 'Đã đạt thời lượng gợi ý' : recorded > end ? 'Bạn có thể kết thúc câu trả lời' : `Nên nói ${start}–${end} giây`}
                </span>}
                <span className="tabular-nums">Đã ghi {formatTime(recorded)}</span>
            </div>
        </section>
    );
}
