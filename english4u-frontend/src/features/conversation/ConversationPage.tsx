import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Input, Select, type InputRef } from 'antd';
import { AudioOutlined, AudioMutedOutlined, PlayCircleFilled, SendOutlined, CommentOutlined, BulbOutlined, SafetyOutlined, FormOutlined } from '@ant-design/icons';
import { SpeakingAvatarCanvas } from '../exam-taking/components/speaking/SpeakingAvatarCanvas';
import { jamesRoomStyles } from '../exam-taking/styles/speakingRunner.styles';
import { JamesLive, type Speaker } from './JamesLive';

const scenarios = [
    ['Gọi món tại quán cà phê', 'Bạn muốn đặt một món uống và hỏi về giá.', 'You are a barista. Welcome me to your coffee shop.'],
    ['Phỏng vấn xin việc', 'Giới thiệu bản thân và kể về kinh nghiệm của bạn.', 'Interview me for my first job.'],
    ['Làm thủ tục sân bay', 'Hỏi về hành lý và chọn chỗ ngồi.', 'You are an airport check-in agent. I need to check in.'],
    ['Trò chuyện tự do', 'Kể cho James nghe về ngày của bạn.', 'Talk to me like a friend about my day.'],
];

const openers = [
    'Could I get an iced latte, please? How much is it?',
    'Thanks for meeting with me. I’d love to tell you about my first project.',
    'Could I have a window seat, please?',
    'Something interesting happened on my way home today.',
    'Hi, James! Could we start with a quick introduction?',
];

const phrases = [
    [
        ['What would you recommend?', 'Bạn gợi ý món nào?'],
        ['Could I have it with less ice?', 'Cho mình ít đá được không?'],
        ['Can I get that to go?', 'Mình mang đi được không?'],
    ],
    [
        ['Let me give you an example.', 'Để tôi đưa ra một ví dụ.'],
        ['I work well in a team.', 'Tôi làm việc nhóm tốt.'],
        ['What would a typical day look like?', 'Một ngày làm việc thường diễn ra thế nào?'],
    ],
    [
        ['Can I check this bag in?', 'Tôi ký gửi túi này được không?'],
        ['Is there an aisle seat available?', 'Còn ghế gần lối đi không?'],
        ['What time does boarding start?', 'Mấy giờ bắt đầu lên máy bay?'],
    ],
    [
        ['How did your day go?', 'Hôm nay bạn thế nào?'],
        ['What happened next?', 'Sau đó chuyện gì xảy ra?'],
        ['That reminds me of something.', 'Chuyện đó làm mình nhớ ra một điều.'],
    ],
    [
        ['Could you say that again?', 'Bạn nói lại được không?'],
        ['Let me think for a moment.', 'Cho mình suy nghĩ một chút.'],
        ['Could you give me an example?', 'Bạn cho mình một ví dụ được không?'],
    ],
];

const customTopic = scenarios.length;
const topicOptions = [
    ...scenarios.map(([label], value) => ({ label, value })),
    { label: 'Tự nhập tình huống', value: customTopic },
];

export function Component() {
    const [topic, setTopic] = useState(0);
    const [customScenario, setCustomScenario] = useState('');
    const isCustom = topic === customTopic;
    const missingScenario = isCustom && !customScenario.trim();
    const [mode, setMode] = useState<'idle' | 'connecting' | 'live' | 'paused' | 'reconnecting'>('idle');
    const [messages, setMessages] = useState<{ speaker: Speaker; text: string }[]>([]);
    const [text, setText] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [restored, setRestored] = useState(false);
    const [mic, setMic] = useState(false);
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [level, setLevel] = useState(0);
    const session = useRef<JamesLive>();
    const reply = useRef<InputRef>(null);
    const transcript = useRef<HTMLDivElement>(null);
    const live = mode === 'live';
    useEffect(() => () => session.current?.close(), []);
    useEffect(() => {
        const box = transcript.current;
        if (box) box.scrollTop = box.scrollHeight;
    }, [messages]);

    function start() {
        if (session.current || missingScenario) return;
        if (!window.AudioContext) return setError('Trình duyệt chưa hỗ trợ âm thanh trực tiếp.');
        setError('');
        setRestored(false);
        setMessages([]);
        setText('');
        setMode('connecting');
        const client = new JamesLive({
            ready: () => { setMode('live'); setError(''); },
            notice: setNotice,
            restoredFromText: () => setRestored(true),
            paused: (reason, automatic) => {
                setMode(automatic ? 'reconnecting' : 'paused');
                setMic(false);
                setAsking(false);
                setError(automatic ? '' : reason);
            },
            busy: setBusy,
            end: message => {
                session.current = undefined;
                setMode('idle');
                setMic(false);
                setAsking(false);
                setBusy(false);
                setError(message);
            },
            level: setLevel,
            text: (speaker, part, append) => setMessages(old => {
                const prev = old[old.length - 1];
                return append && prev?.speaker === speaker
                    ? [...old.slice(0, -1), { speaker, text: prev.text + part }]
                    : [...old, { speaker, text: part }];
            }),
        });
        session.current = client;
        void client.connect(isCustom
            ? `Role-play this learner scenario in English. Follow the specified roles, stay in character and let me speak for myself. Open with a short question in character. Scenario: ${JSON.stringify(customScenario.trim())}`
            : scenarios[topic][2]);
    }

    async function toggleMic() {
        const client = session.current;
        if (!client) return;
        if (mic) { client.stopMic(); setMic(false); return; }
        setAsking(true);
        setError('');
        try {
            const started = await client.startMic();
            if (started && session.current === client) setMic(true);
        } catch {
            client.stopMic();
            if (session.current === client) setError('Chưa bật được micro. Hãy kiểm tra quyền truy cập hoặc nhập câu trả lời.');
        } finally { if (session.current === client) setAsking(false); }
    }

    return <main className="mx-auto max-w-6xl py-4 text-slate-900">
        <style>{jamesRoomStyles}</style>
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <SpeakingAvatarCanvas idleLabel="James · Bạn luyện nói" isPromptPlaying={level > .02} promptAudioLevel={level} microphoneLevel={0}
                    activeViseme={level > .65 ? 'A' : level > .25 ? 'D' : 'B'} isRecording={mic && level <= .02} />
                <label className="mb-2 block font-semibold" htmlFor="scenario">Tình huống</label>
                <Select id="scenario" className="w-full" size="large" value={topic} disabled={mode !== 'idle'}
                    options={topicOptions} onChange={setTopic} />
                {isCustom ? (
                    <div className="mt-3 pb-5">
                        <label className="mb-2 block font-semibold" htmlFor="custom-scenario">Bạn và James sẽ đóng vai gì?</label>
                        <Input.TextArea id="custom-scenario" value={customScenario} readOnly={mode !== 'idle'}
                            onChange={event => setCustomScenario(event.target.value)} maxLength={500} showCount
                            autoSize={{ minRows: 3, maxRows: 5 }}
                            placeholder="Ví dụ: James là thủ thư, mình là sinh viên muốn mượn sách về thiên văn học." />
                    </div>
                ) : <p className="mt-2 text-slate-600">{scenarios[topic][1]}</p>}
                <div className="my-4 flex flex-wrap gap-3 [&>.ant-btn-primary]:grow [&>.ant-btn]:!h-11">
                    {mode === 'idle' ? <Button size="large" type="primary" icon={<PlayCircleFilled />} disabled={missingScenario} onClick={start}>Bắt đầu hội thoại</Button>
                        : <>
                            {mode === 'paused' && <Button type="primary" size="large" icon={<PlayCircleFilled />}
                                onClick={() => {
                                    setError('');
                                    setMode('reconnecting');
                                    void session.current?.resume();
                                }}>Tiếp tục hội thoại</Button>}
                            {live && <Button size="large" loading={asking} type="primary" icon={mic ? <AudioMutedOutlined /> : <AudioOutlined />}
                                onClick={toggleMic}>{mic ? 'Tắt micro' : 'Bật micro'}</Button>}
                            <Button size="large" danger onClick={() => session.current?.close()}>{mode === 'connecting' ? 'Hủy kết nối' : 'Kết thúc'}</Button>
                        </>}
                </div>
                <p className="flex items-start gap-2 text-[13px] leading-5 text-slate-600">
                    <SafetyOutlined className="mt-1 shrink-0 text-blue-700" />
                    Tin nhắn được gửi đến dịch vụ AI để James trả lời. Âm thanh chỉ được gửi khi micro bật. Tắt micro hoặc kết thúc hội thoại để dừng gửi.
                </p>
                {notice && <Alert className="mt-3" type="info" message={notice} showIcon />}
                {restored && live && <Alert className="mt-3" type="info" message="James đang dùng tối đa 16 tin nhắn gần nhất để tiếp tục trong phiên mới." showIcon />}
                {error && <Alert className="mt-3" type="warning" message={error} showIcon />}
            </section>
            <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-4">
                    <h2 className="flex items-center gap-2 text-lg font-bold"><CommentOutlined className="text-blue-700" /> Nội dung hội thoại</h2>
                    <span role="status" className="text-sm font-medium text-blue-700">{mode === 'paused' ? 'Tạm dừng' : mode === 'reconnecting' ? 'Đang kết nối lại…' : mode === 'connecting' ? 'Đang kết nối…' : live ? busy ? 'James đang trả lời' : 'Đến lượt bạn' : messages.length ? 'Đã kết thúc' : ''}</span>
                </div>
                <div ref={transcript} role="log" aria-label="Tin nhắn" className="flex h-[clamp(320px,48vh,480px)] flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-5 lg:h-0 lg:grow">
                    {!messages.length && <div className="m-auto w-full max-w-sm py-4">
                        {mode !== 'idle' ? <p className="text-center text-slate-600">
                            {mode === 'paused' ? 'Tiếp tục phiên để trò chuyện với James.' : 'Đang chuẩn bị hội thoại…'}
                        </p> : <>
                            <div className="mb-3 flex items-center gap-2 font-semibold text-blue-800">
                                <BulbOutlined /> Gợi ý mở lời
                            </div>
                            <blockquote lang="en" className="rounded-2xl rounded-bl-sm bg-blue-50 p-5 text-xl font-semibold leading-relaxed text-blue-950">
                                {openers[topic]}
                            </blockquote>
                            <p className="mt-4 leading-6 text-slate-600">Khi James nói xong, hãy bật micro hoặc gõ câu trả lời. Bạn có thể xin nhận xét bằng tiếng Việt sau lượt đầu tiên.</p>
                        </>}
                    </div>}
                    {messages.map((m,i) => <div key={i} className={`max-w-[90%] rounded-2xl px-4 py-3 [overflow-wrap:anywhere] ${m.speaker === 'Bạn' ? 'self-end rounded-br-sm bg-blue-700 text-white' : 'self-start rounded-bl-sm bg-slate-100'}`}>
                        <strong className={m.speaker === 'Bạn' ? 'text-xs text-blue-100' : 'text-xs text-blue-800'}>{m.speaker}</strong>
                        <p className="mt-1 whitespace-pre-wrap leading-6">{m.text}</p>
                    </div>)}
                </div>
                <div className="border-t border-slate-200 p-4 sm:p-5">
                <Button icon={<FormOutlined />} className="mb-3" disabled={!live || asking || busy || !messages.some(m => m.speaker === 'Bạn')}
                    onClick={() => { session.current?.stopMic(); setMic(false); session.current?.send('Please give me feedback in Vietnamese.', false); }}>
                    Nhận xét bằng tiếng Việt
                </Button>
                <form className="flex gap-2" onSubmit={e => {
                    e.preventDefault();
                    if (!text.trim() || !live || busy || mic) return;
                    session.current?.send(text.trim());
                    setText('');
                }}>
                    <Input ref={reply} size="large" aria-label="Câu trả lời" placeholder={mic ? 'Tắt micro để gõ' : 'Nhập câu trả lời…'} maxLength={500}
                        disabled={!live || mic} value={text} onChange={e => setText(e.target.value)} />
                    <Button aria-label="Gửi" type="primary" size="large" htmlType="submit" icon={<SendOutlined />} disabled={!live || busy || mic || !text.trim()} />
                </form>
                </div>
            </section>
        </div>
        <section aria-labelledby="useful-phrases" className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="useful-phrases" className="flex items-center gap-2 text-lg font-bold">
                    <BulbOutlined className="text-blue-700" /> Câu nói hữu ích
                </h2>
                {live && <span className="text-sm text-slate-600">
                    {mic ? 'Tắt micro để chèn câu mẫu' : 'Chọn một câu để thêm vào ô trả lời'}
                </span>}
            </div>
            <div className="mt-3 grid divide-y divide-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
                {phrases[topic].map(([phrase, meaning]) => {
                    const draft = [text.trimEnd(), phrase].filter(Boolean).join(' ');
                    return <button key={phrase} type="button" disabled={!live || mic || draft.length > 500}
                        className="min-w-0 px-3 py-2 text-left enabled:cursor-pointer enabled:hover:bg-blue-50 focus-visible:outline-blue-700"
                        onClick={() => {
                            setText(draft);
                            reply.current?.focus({ cursor: 'end' });
                        }}>
                        <span lang="en" className="block font-semibold text-blue-800">{phrase}</span>
                        <span className="mt-1 block text-sm text-slate-600">{meaning}</span>
                    </button>;
                })}
            </div>
        </section>
    </main>;
}
