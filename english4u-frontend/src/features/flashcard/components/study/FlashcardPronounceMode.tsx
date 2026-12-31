import { useEffect, useRef, useState } from 'react';
import { Button, Card, Tag } from 'antd';
import { AudioOutlined, SoundOutlined } from '@ant-design/icons';
import type { FlashcardItemDto } from '../../types/flashcard.types';
import { flashcardService } from '../../services/flashcard.service';

type Result = Awaited<ReturnType<typeof flashcardService.pronounce>>;
type Props = {
    currentCard: FlashcardItemDto;
    deckId: string;
    last: boolean;
    onPlayAudio: () => void;
    onAccept: () => Promise<void>;
    onSkip: () => void;
};

function tip(sound: string) {
    if (['b', 'p'].includes(sound)) return 'Khép hai môi rồi mở nhanh. Bật hơi rõ với /p/, rung nhẹ cổ họng với /b/.';
    if (['d', 't'].includes(sound)) return 'Chạm đầu lưỡi vào lợi trên rồi nhả nhẹ. Giữ âm cuối gọn, tránh thêm âm “ờ”.';
    if (['ɡ', 'k'].includes(sound)) return 'Nâng phần sau của lưỡi chạm vòm mềm rồi nhả ra. Giữ âm cuối gọn, tránh thêm âm “ờ”.';
    if (sound === 'l') return 'Đặt đầu lưỡi ngay sau răng trên, cho hơi đi qua hai bên lưỡi.';
    if (sound === 'ʃ') return 'Hơi tròn môi, lùi lưỡi một chút so với khi nói /s/ và đẩy hơi đều.';
    if (sound === 'i') return 'Nâng phần trước của lưỡi, kéo nhẹ khóe môi sang hai bên và giữ âm đều.';
    if (['s', 'z'].includes(sound)) return 'Đưa đầu lưỡi sát lợi trên, giữ khe hẹp để hơi đi qua. Chỉ rung cổ họng khi đọc /z/.';
    if (['f', 'v'].includes(sound)) return 'Chạm nhẹ răng trên vào môi dưới và đẩy hơi ra. Với /v/, hãy rung cổ họng.';
    if (sound === 'ɹ') return 'Hơi tròn môi, kéo đầu lưỡi về sau và tránh chạm vòm miệng.';
    if (sound === 'ə') return 'Thả lỏng hàm và đọc âm “ơ” thật nhẹ, ngắn.';
    if (sound === 'ɪ') return 'Thả lỏng môi, nâng nhẹ phần trước lưỡi và đọc ngắn hơn âm /i/.';
    if (['θ', 'ð'].includes(sound)) return 'Đặt nhẹ đầu lưỡi giữa hai hàm răng rồi đẩy hơi ra.';
    if (sound === 'eɪ') return 'Bắt đầu ở âm /e/ rồi lướt nhẹ sang /ɪ/.';
    if (sound === 'æ') return 'Mở hàm, đưa lưỡi ra trước và giữ môi hơi bè.';
    return 'Nghe mẫu chậm, tập riêng âm này rồi đọc lại cả từ.';
}

export function FlashcardPronounceMode({ currentCard, deckId, last, onPlayAudio, onAccept, onSkip }: Props) {
    const [phase, setPhase] = useState<'idle' | 'opening' | 'recording' | 'checking' | 'saving'>('idle');
    const [result, setResult] = useState<Result>();
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');
    const stop = useRef<() => void>(() => {});
    const cancel = useRef<AbortController | null>(null);
    useEffect(() => () => cancel.current?.abort(), []);
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

    async function record() {
        const controller = new AbortController();
        cancel.current = controller;
        const { signal } = controller;
        setError('');
        setPhase('opening');
        try {
            if (!window.MediaRecorder) throw new Error();
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const release = () => stream.getTracks().forEach(track => track.stop());
            if (signal.aborted) return release();
            signal.addEventListener('abort', release);
            const recorder = new MediaRecorder(stream);
            const chunks: Blob[] = [];
            recorder.ondataavailable = e => chunks.push(e.data);
            stop.current = () => { if (recorder.state === 'recording') recorder.stop(); };
            recorder.onerror = () => {
                controller.abort();
                setError('Ghi âm bị gián đoạn. Hãy thử lại.');
                setPhase('idle');
            };
            recorder.onstop = async () => {
                clearTimeout(timer);
                release();
                if (signal.aborted) return;
                const blob = new Blob(chunks, { type: recorder.mimeType });
                setUrl(URL.createObjectURL(blob));
                setPhase('checking');
                try {
                    const data = await flashcardService.pronounce(deckId, currentCard.id, blob, signal);
                    if (!signal.aborted) setResult(data);
                } catch {
                    if (!signal.aborted) setError('Chưa phân tích được bản ghi. Hãy thử đọc lại.');
                } finally {
                    if (!signal.aborted) setPhase('idle');
                }
            };
            recorder.start();
            const timer = window.setTimeout(stop.current, 10000);
            signal.addEventListener('abort', () => clearTimeout(timer));
            setResult(undefined);
            setUrl('');
            setPhase('recording');
        } catch {
            if (signal.aborted) return;
            controller.abort();
            setError('Không mở được micro. Kiểm tra quyền ghi âm của trình duyệt.');
            setPhase('idle');
        }
    }

    const busy = phase !== 'idle';
    const sounds = result?.sounds ?? [];
    const uncertain = sounds.find(s => !s.detected);
    const canCompare = (result?.matched || result?.status === 'close') && result?.phonesAvailable && sounds.length > 0 &&
        sounds.filter(s => s.detected).length >= Math.ceil(sounds.length / 2);
    const verdict = result?.status ?? (result?.matched ? 'word_only' : result?.transcript ? 'incorrect' : 'retry');
    const score = result?.score;
    const heading = score != null
        ? score >= 90 ? 'Phát âm rất tốt' : score >= 80 ? 'Phát âm tốt'
            : score >= 65 ? 'Gần đúng, hãy luyện thêm' : score >= 40 ? 'Cần luyện thêm' : 'Chưa chính xác'
        : {
        correct: 'Bạn đọc đúng từ rồi!',
        close: 'Gần đúng rồi, hãy thử lại',
        incorrect: 'Chưa khớp với từ trên thẻ',
        retry: 'Chưa nghe rõ, hãy đọc lại',
        word_only: 'Máy nghe đúng từ trên thẻ',
    }[verdict];
    return <Card className="text-center">
        <h2 className="mb-3 break-words text-3xl font-bold">{currentCard.word}</h2>
        <p>{currentCard.phonetic}</p>
        <div className="my-5 flex flex-wrap justify-center gap-3">
            <Button size="large" icon={<SoundOutlined />} disabled={busy} onClick={onPlayAudio}>Nghe giọng mẫu</Button>
            <Button size="large" type="primary" danger={phase === 'recording'} icon={<AudioOutlined />}
                loading={phase === 'opening' || phase === 'checking'} disabled={phase === 'saving'}
                onClick={() => phase === 'recording' ? stop.current() : void record()}>
                {phase === 'recording' ? 'Dừng và kiểm tra' : phase === 'checking' ? 'Đang phân tích' : url ? 'Đọc lại' : 'Bắt đầu đọc'}
            </Button>
        </div>
        <p className="text-sm text-slate-600">Ghi tối đa 10 giây. Khi dừng, bản ghi được gửi đến máy chủ để phân tích.</p>
        {url && <audio className="mx-auto mt-4 w-full max-w-md" controls src={url} aria-label="Nghe lại bản ghi" />}
        <div aria-live="polite">
            {error && <p className="mt-4 text-red-700">{error}</p>}
            {result && <div className="mx-auto my-5 max-w-lg rounded-xl bg-slate-50 p-4 text-left">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className={result.matched ? 'text-emerald-800' : 'text-amber-800'}>{heading}</strong>
                    {result.score != null && <span className="text-sm text-slate-600">Điểm tham khảo <b className="text-lg text-blue-700">{result.score}/100</b></span>}
                </div>
                {result.transcript && <p className="my-2 break-words">Máy nghe được “{result.transcript}”</p>}
                {canCompare ? <>
                    <p className="mb-2">Các âm trong từ hoặc cụm từ</p>
                    {result.sounds.map(({ ipa, detected }, i) => <Tag key={i} color={detected ? 'green' : 'orange'}>
                        /{ipa}/ · {detected ? 'Đã nghe' : 'Chưa rõ'}
                    </Tag>)}
                    {uncertain && <p className="mt-3">Thử lại /{uncertain.ipa}/. {tip(uncertain.ipa)}</p>}
                    {!result.matched && <p className="mt-2">Nghe lại giọng mẫu rồi đọc lại để ghi nhận thẻ.</p>}
                </> : <p className="mt-2">{verdict === 'retry'
                    ? 'Chưa đủ chắc chắn để chấm điểm. Hãy đọc riêng từ trên thẻ ở nơi yên tĩnh.'
                    : !result.matched ? 'Nghe lại giọng mẫu và thử đọc chậm cả từ.'
                    : 'Chưa đủ dữ liệu để chấm từng âm. Bạn vẫn có thể ghi nhận từ này.'}</p>}
            </div>}
        </div>
        {result?.matched && <Button type="primary" loading={phase === 'saving'} disabled={busy}
            onClick={async () => { setPhase('saving'); try { await onAccept(); } finally { setPhase('idle'); } }}>
            {last ? 'Ghi nhận và hoàn thành' : 'Ghi nhận và học từ tiếp theo'}
        </Button>}
        <Button type="link" disabled={busy} onClick={onSkip}>{last ? 'Về bộ thẻ' : 'Bỏ qua'}</Button>
    </Card>;
}

