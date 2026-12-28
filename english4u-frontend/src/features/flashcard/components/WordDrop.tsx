import { useEffect, useReducer, useRef, useState } from 'react';
import { Button, Progress, Checkbox, Radio, Segmented, Spin } from 'antd';
import { WordDropMusic } from './WordDropMusic';
import { SoundOutlined, HeartFilled, PauseOutlined, PlayCircleOutlined, ThunderboltFilled, TrophyOutlined, ReloadOutlined, SettingOutlined, ArrowLeftOutlined, FlagOutlined } from '@ant-design/icons';
import { AppDrawer } from '@/components/AppDrawer';
import { useDeckCardsQuery } from '../hooks/useFlashcardQueries';
import type { FlashcardDeckDto, FlashcardItemDto } from '../types/flashcard.types';
import { playSpeechSynthesis } from '../utils/flashcard.utils';
import { answer, gameReducer, modes, shuffle, startGame } from './wordDropGame';
import './wordDrop.css';

function tone(context: AudioContext | null, frequency: number, duration: number, delay = 0) {
    if (!context) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.065, start + .006);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
}

export function WordDrop({ deck }: { deck: FlashcardDeckDto }) {
    const [open, setOpen] = useState(false);
    return <>
        <Button disabled={!deck.totalCards} icon={<ThunderboltFilled />} onClick={() => setOpen(true)}>Thử thách</Button>
        {open && <Challenge deck={deck} close={() => setOpen(false)} />}
    </>;
}

function Challenge({ deck, close }: { deck: FlashcardDeckDto; close: () => void }) {
    const query = useDeckCardsQuery(deck.id);
    const [mode, setMode] = useState(1);
    const [count, setCount] = useState(10);
    const [due, setDue] = useState(false);
    const [voice, setVoice] = useState(false);
    const [round, setRound] = useState<FlashcardItemDto[]>([]);
    const [gameId, setGameId] = useState(0);
    const cards = (query.data ?? []).filter(c => c.word.trim() && c.meaningVi.trim()
        && (!due || Date.parse(c.nextReviewDate) <= Date.now()));
    function start(pool: FlashcardItemDto[], difficulty = mode) {
        setMode(difficulty);
        setRound(shuffle([...new Set(pool)]).slice(0, count));
        setGameId(id => id + 1);
    }
    const playing = round.length > 0;
    return <AppDrawer open title="Word Drop · Thử thách từ rơi" width={playing ? '100%' : 480}
        viewKey={gameId} onClose={close} maskClosable={!playing} keyboard={!playing}
        styles={playing ? { body: { padding: 0 } } : undefined}
        footer={!playing && <Button type="primary" size="large" block icon={<PlayCircleOutlined />}
            disabled={!cards.length || query.isError} onClick={() => start(cards)}>
            Bắt đầu · {Math.min(count, cards.length)} từ
        </Button>}>
        {playing ? <Round key={gameId} cards={round} mode={mode} voice={voice} replay={start}
            setup={() => setRound([])} exit={close} /> :
        <div className="flex flex-col gap-5">
            <div className="rounded-2xl bg-blue-50 p-5">
                <h3 className="text-lg font-bold text-blue-900 [overflow-wrap:anywhere]">{deck.title}</h3>
                <p className="mt-2">Đọc nghĩa tiếng Việt và gõ từ tiếng Anh trước khi thẻ chạm đáy. Đúng từ, thẻ tự biến mất. Hết giờ mất một mạng.</p>
            </div>
            <strong>Độ khó</strong>
            <Radio.Group value={mode} onChange={e => setMode(e.target.value)}>
                {modes.map(([label, hint], i) => <div key={label} className="mb-3">
                    <Radio value={i}><b>{label}</b> · {hint}</Radio>
                </div>)}
            </Radio.Group>
            <strong>Số từ trong ván</strong>
            <Segmented block options={[5,10,20,50]} value={count} onChange={setCount} />
            <Checkbox checked={due} onChange={e => setDue(e.target.checked)}>Chỉ dùng thẻ đến hạn ôn</Checkbox>
            <Checkbox checked={voice} onChange={e => setVoice(e.target.checked)}>Đọc từ khi trả lời đúng</Checkbox>
            {query.isLoading ? <Spin /> : query.isError ? <Button onClick={() => query.refetch()}>Tải lại bộ thẻ</Button>
                : !cards.length ? <p role="status">Không có thẻ phù hợp. Hãy kiểm tra từ, nghĩa hoặc bộ lọc.</p>
                : <p className="text-slate-600">Có {cards.length} thẻ phù hợp. Điểm thử thách chỉ tính trong ván này.</p>}
        </div>}
    </AppDrawer>;
}

function Round({ cards, mode, voice, replay, setup, exit }: {
    cards: FlashcardItemDto[]; mode: number; voice: boolean;
    replay: (cards: FlashcardItemDto[], difficulty?: number) => void; setup: () => void; exit: () => void;
}) {
    const [game, dispatch] = useReducer(gameReducer, undefined, () => startGame(cards, mode));
    const input = useRef<HTMLInputElement>(null);
    const ended = !game.drops.length && !game.wait;
    const active = game.drops.find(d => d.lane === game.target);
    const [choosing, setChoosing] = useState(false);
    const [effects, setEffects] = useState(true);
    const [video, setVideo] = useState('');
    const audio = useRef<AudioContext | null>(null);
    const word = active ? answer(active.card.word) : '';
    const [caret, setCaret] = useState(0);
    const wrong = active && !answer(active.card.word).startsWith(answer(game.typed));
    useEffect(() => {
        if (ended || game.paused || choosing) return;
        input.current?.focus({ preventScroll: true });
        let last = performance.now();
        const timer = window.setInterval(() => {
            const now = performance.now();
            dispatch({ type: 'tick', seconds: (now-last)/1000 });
            last = now;
        }, 80);
        const pause = () => { if (document.hidden) dispatch({ type: 'pause', paused: true }); };
        document.addEventListener('visibilitychange', pause);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', pause);
        };
    }, [ended, game.paused, choosing]);
    useEffect(() => {
        if (voice && game.result?.correct) playSpeechSynthesis(game.result.word);
    }, [voice, game.result]);
    useEffect(() => () => { if (voice) window.speechSynthesis?.cancel(); }, [voice]);

    useEffect(() => () => { void audio.current?.close(); }, []);
    useEffect(() => {
        if (effects && game.result) {
            if (game.result.correct) {
                tone(audio.current, 660, .14);
                tone(audio.current, 990, .24, .09);
            } else tone(audio.current, 180, .32);
        }
    }, [game.result, effects]);
    function unlockSound() {
        if (!window.AudioContext) return;
        audio.current ??= new AudioContext();
        if (audio.current.state === 'suspended') void audio.current.resume();
    }

    if (ended) {
        const missed = [...new Set(game.missed)];
        const correct = game.done - game.missed.length;
        const percent = Math.round(100 * correct / game.done);
        return <section className="wd-finish">
            <div className="wd-summary">
                <div className="wd-stats">
                    <div className="wd-mode">{game.lives ? <TrophyOutlined /> : <FlagOutlined />} Word Drop · {modes[mode][0]}</div>
                    <h2 tabIndex={-1} ref={node => { node?.focus({ preventScroll: true }); }} role="status">{!game.lives ? 'Bạn đã hết mạng' : missed.length ? 'Hoàn thành thử thách' : 'Chính xác tuyệt đối!'}</h2>
                    <Progress type="circle" size={174} strokeWidth={5} strokeColor="#ffdb82" trailColor="#ffffff30"
                        percent={percent} format={() => <span className="wd-percent"><b>{percent}%</b>Độ chính xác</span>} />
                    <div className="wd-metrics">
                        <span><b>{game.score}</b>Điểm</span>
                        <span><b>{correct}/{game.done}</b>Lượt đúng</span>
                        <span><b>{game.best}</b>Chuỗi tốt nhất</span>
                    </div>
                </div>
                <div className="wd-review">
                    <h3>{missed.length ? 'Từ cần luyện lại' : 'Từ đã chinh phục'} <span>{missed.length || cards.length}</span></h3>
                    <p>{missed.length ? 'Nghe lại cách đọc rồi thử gõ lại các từ đã bỏ lỡ.' : 'Bạn đã gõ đúng tất cả các từ trong ván này.'}</p>
                    <ul>
                        {(missed.length ? missed : cards).map(c => <li key={c.id}>
                            <div><b lang="en">{c.word}</b><div>{c.meaningVi}</div></div>
                            <Button shape="circle" aria-label={'Nghe ' + c.word} icon={<SoundOutlined />}
                                onClick={() => playSpeechSynthesis(c.word)} />
                        </li>)}
                    </ul>
                    <div className="wd-actions">
                        {!!missed.length && <Button size="large" type="primary" icon={<PlayCircleOutlined />}
                            onClick={() => replay(missed, mode === 3 ? 1 : mode)}>Luyện lại {missed.length} từ</Button>}
                        <Button size="large" type={missed.length ? 'default' : 'primary'}
                            icon={<ReloadOutlined />} onClick={() => replay(cards)}>Chơi lại</Button>
                    </div>
                    <div className="wd-links">
                        <Button type="text" icon={<ArrowLeftOutlined />} onClick={exit}>Về bộ thẻ</Button>
                        <Button type="text" icon={<SettingOutlined />} onClick={setup}>Đổi thiết lập</Button>
                    </div>
                </div>
            </div>
        </section>;
    }

    return <section className="wd-field">

        <div className="wd-score">
            <strong>{game.score} điểm</strong>
            <span>Chuỗi {game.combo}</span>
            <span>{game.done}{mode !== 3 && '/' + cards.length} từ</span>
            <span aria-label={game.lives+' mạng'}>{[1,2,3].map(i => <HeartFilled key={i}
                style={{ color: i <= game.lives ? '#ff6882' : '#536484' }} />)}</span>
            <div className="wd-audio">
                <WordDropMusic paused={game.paused} duck={voice && !!game.result?.correct}
                    onOpen={setChoosing} onVideo={setVideo} />
                <button type="button" aria-pressed={effects} onClick={() => { unlockSound(); setEffects(!effects); input.current?.focus(); }}>
                    <SoundOutlined /> Hiệu ứng
                </button>
            </div>
            <Button shape="circle" aria-label="Tạm dừng" icon={<PauseOutlined />}
                onClick={() => dispatch({type:'pause',paused:true})} />
        </div>
        <div className="wd-stage" data-multi={mode >= 2}>
        <div className="wd-meteors" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => <i key={index} />)}
        </div>
        {video && <iframe className="wd-video" title="Nhạc YouTube" src={video}
            referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen" />}
        <div className="wd-sky" onPointerDown={unlockSound}>
            <div className="wd-moon" aria-hidden />
            {!game.paused && !game.result && game.drops.map(d => {
                if (d.left > d.duration) return null;
                const selected = game.target === d.lane;
                const ratio = 1-d.left/d.duration;
                const word = answer(d.card.word);
                return <div key={d.lane} className="wd-lane" style={{order:d.lane}}>
                    <button type="button" aria-pressed={selected} className={'wd-card'+(d.left<3?' danger':'')}
                        style={{top: ratio*100+'%', transform: 'translateY(-'+ratio*100+'%)'}}
                        onClick={() => { dispatch({ type:'select',lane:d.lane }); input.current?.focus(); }}>
                        <small>{Math.ceil(d.left)} giây</small>
                        <strong>{d.card.meaningVi}</strong>
                        <span className="wd-slots" aria-hidden>
                            {Array.from(word).map((letter,i) => {
                                const value = selected ? game.typed.toLowerCase().replace(/[‘’]/g,"'")[i] : '';
                                return letter === ' ' ? <span key={i} style={{width:10}} /> :
                                    <i key={i} className={value ? value===letter?'hit':'miss':''}>
                                        {value || (mode===0 && i===0 ? letter : '')}
                                    </i>;
                            })}
                        </span>
                    </button>
                </div>;
            })}
            {game.result && <div role="status" className="wd-result">
                <strong>{game.result.word}</strong>
                {game.result.correct ? '+'+game.result.points+' điểm' : 'Hết giờ · Mất một mạng'}
            </div>}
            {game.paused && <div className="wd-result">
                <strong>Đã tạm dừng</strong>
                <Button type="primary" size="large" onClick={() => dispatch({type:'pause',paused:false})}>Tiếp tục</Button>
                <Button onClick={setup}>Kết thúc ván</Button>
            </div>}
        </div>
        </div>
        <div className="wd-controls">
            <label className="wd-entry">
            <span className="wd-keys" aria-hidden>
                {Array.from(word).map((letter,i) => {
                    const value = game.typed[i];
                    const status = value ? (value.toLowerCase().replace(/[‘’]/g,"'") === letter ? 'hit' : 'miss') : '';
                    return <span key={i} className={status + (i === Math.min(caret, game.typed.length, word.length-1) ? ' current' : '')}>
                        {value === ' ' || (!value && letter === ' ') ? '␣' : value}
                    </span>;
                })}
            </span>
            <input ref={input} maxLength={word.length} onSelect={e => setCaret(e.currentTarget.selectionStart ?? 0)}
                onKeyDown={unlockSound} onPointerDown={unlockSound} readOnly={!!game.result} aria-label="Gõ từ tiếng Anh" autoComplete="off" autoCapitalize="none" spellCheck={false}
                autoCorrect="off" value={game.typed} aria-invalid={!!wrong} disabled={game.paused}
                onChange={e => {
                    const value = e.target.value;
                    setCaret(e.target.selectionStart ?? value.length);
                    if (effects) {
                        unlockSound();
                        tone(audio.current, value.length < game.typed.length ? 340 : 510, .048);
                    }
                    dispatch({type:'type',value});
                }} />
            </label>
            <div>{wrong ? 'Chưa khớp, hãy xóa chữ sai và thử lại.' : mode >= 2 ? 'Chạm vào thẻ để chọn từ khác.' : 'Gõ đúng để phá thẻ, không cần nhấn Enter.'}</div>
        </div>
    </section>;
}
