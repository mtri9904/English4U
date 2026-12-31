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
    if (['θ', 'ð'].includes(sound)) return 'Đặt nhẹ đầu lưỡi giữa hai hàm răng rồi đẩy hơi ra.';
    if (['p', 't', 'k'].includes(sound)) return 'Chặn luồng hơi rồi nhả nhẹ, tránh thêm âm “ờ” phía sau.';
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
    // Sparse matches cannot reliably locate an individual pronunciation issue.
    const canCompare = result?.matched && result.phonesAvailable && sounds.length > 0 &&
        sounds.filter(s => s.detected).length >= Math.ceil(sounds.length / 2);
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
                <strong>{result.matched ? 'Máy nghe đúng từ trên thẻ' : result.transcript ? 'Chưa khớp với thẻ' : 'Chưa nghe rõ. Hãy đọc lại gần micro hơn.'}</strong>
                {result.transcript && <p className="my-2">Máy nghe được “{result.transcript}”</p>}
                {canCompare ? <>
                    <p className="mb-2">Âm tham khảo theo cách đọc Mỹ</p>
                    {result.sounds.map(({ ipa, detected }, i) => <Tag key={i} color={detected ? 'green' : 'orange'}>
                        /{ipa}/ · {detected ? 'Đã nghe' : 'Chưa rõ'}
                    </Tag>)}
                    {uncertain && <p className="mt-3">Thử lại /{uncertain.ipa}/. {tip(uncertain.ipa)}</p>}
                </> : result.transcript && <p>Chưa đủ dữ liệu để nhận xét từng âm. Bạn có thể nghe mẫu và đọc lại.</p>}
            </div>}
        </div>
        {result?.matched && <Button type="primary" loading={phase === 'saving'} disabled={busy}
            onClick={async () => { setPhase('saving'); try { await onAccept(); } finally { setPhase('idle'); } }}>
            {last ? 'Ghi nhận và hoàn thành' : 'Ghi nhận và học từ tiếp theo'}
        </Button>}
        <Button type="link" disabled={busy} onClick={onSkip}>{last ? 'Về bộ thẻ' : 'Bỏ qua'}</Button>
    </Card>;
}

