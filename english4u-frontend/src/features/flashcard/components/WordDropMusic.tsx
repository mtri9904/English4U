import { useEffect, useRef, useState } from 'react';
import { Button, Input, Modal, Slider, Tabs } from 'antd';
import { CheckOutlined, CustomerServiceOutlined, PlayCircleOutlined } from '@ant-design/icons';

const tracks = [
    ['word-drop', 'Lofi Chill', 'Nhịp chậm, nhẹ nhàng'],
    ['piano', 'Piano thư giãn', 'Phím đàn êm dịu'],
    ['rain', 'Tiếng mưa', 'Âm thanh thiên nhiên'],
    ['jazz', 'Jazz Coffee', 'Giai điệu quán cà phê'],
    ['focus', 'Tập trung', 'Nhạc điện tử tối giản'],
];

export function youtubeSource(link: string) {
    try {
        const url = new URL(link.trim());
        const host = url.hostname.replace(/^(www|music|m)\./, '');
        if (!['https:', 'http:'].includes(url.protocol) || !['youtu.be','youtube.com','youtube-nocookie.com'].includes(host)) return '';
        const [, route, id] = url.pathname.split('/');
        const video = host === 'youtu.be' ? route : route === 'watch' ? url.searchParams.get('v')
            : ['shorts','embed','live'].includes(route) ? id : '';
        const list = url.searchParams.get('list');
        const playlist = list && /^[\w-]{10,100}$/.test(list) ? list : '';
        const base = 'https://www.youtube-nocookie.com/embed/';
        const params = new URLSearchParams({ autoplay: '1', playsinline: '1' });
        if (playlist) params.set('list', playlist);
        if (video && /^[\w-]{11}$/.test(video)) return base + video + '?' + params;
        if (route === 'playlist' && playlist) return base + 'videoseries?' + params;
    } catch { return ''; }
    return '';
}

function preference(key: string) {
    try { return localStorage.getItem('wordDrop.' + key); } catch { return null; }
}

function youtubeKey() {
    try { return 'youtube.' + (localStorage.getItem('userId') || 'guest'); }
    catch { return 'youtube.guest'; }
}

export function WordDropMusic({ paused, duck, onOpen, onVideo }: {
    paused: boolean; duck: boolean; onOpen: (open: boolean) => void; onVideo: (video: string) => void;
}) {
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useState(() => preference('track') || 'word-drop');
    const [volume, setVolume] = useState(() => Math.min(100, Math.max(0, Number(preference('volume') ?? 24) || 0)));
    const [saved] = useState(() => {
        const key = youtubeKey();
        const link = preference(key) || '';
        const source = youtubeSource(link);
        return { key, link: source ? link : '', restore: choice === 'youtube' && preference(key + '.active') === '1' ? source : '' };
    });
    const [playing, setPlaying] = useState(saved.restore ? 'youtube' : '');
    const [link, setLink] = useState(saved.link);
    useEffect(() => { if (saved.restore) onVideo(saved.restore); }, [saved, onVideo]);
    const [error, setError] = useState('');
    const player = useRef<HTMLAudioElement>(null);
    const source = youtubeSource(link);
    const video = playing === 'youtube';

    useEffect(() => {
        try {
            localStorage.setItem('wordDrop.track', choice);
            localStorage.setItem('wordDrop.volume', String(volume));
        } catch { /* Storage may be disabled. */ }
    }, [choice, volume]);
    useEffect(() => {
        if (player.current) player.current.volume = volume / 100 * (duck ? .2 : 1);
    }, [volume, duck]);
    useEffect(() => {
        const audio = player.current;
        if (!audio || !playing || video || paused) return;
        void audio.play().catch(e => {
            if (e.name !== 'AbortError') {
                setPlaying('');
                setError('Không phát được nhạc. Hãy chọn lại bản nhạc.');
            }
        });
        return () => audio.pause();
    }, [playing, paused, video]);

    function toggle(show: boolean) {
        setOpen(show);
        onOpen(show);
    }
    function choose(id: string) {
        try {
            const key = 'wordDrop.' + saved.key;
            if (id === 'youtube') localStorage.setItem(key, link.trim());
            localStorage.setItem(key + '.active', id === 'youtube' ? '1' : '0');
        } catch { /* Playback still works without browser storage. */ }
        setError('');
        setPlaying(id);
        if (id) setChoice(id);
        onVideo(id === 'youtube' ? source : '');
        toggle(false);
    }
    return <>
        <audio ref={player} loop preload="none" src={playing && !video ? '/audio/' + playing + '.wav' : undefined} />
        <button type="button" aria-pressed={!!playing} onClick={() => toggle(true)}>
            <CustomerServiceOutlined /> {video ? 'YouTube' : playing ? tracks.find(t => t[0] === playing)?.[1] : 'Nhạc chill'}
        </button>
        <Modal title="Nhạc khi chơi" open={open} onCancel={() => toggle(false)} footer={null}
            focusTriggerAfterClose={false} width={440} destroyOnHidden>
            <Tabs defaultActiveKey={choice === 'youtube' ? 'youtube' : 'library'} items={[
                { key:'library', label:'Nhạc có sẵn', children: <>
                    {tracks.map(([id, title, description]) => <button type="button" key={id}
                        className="wd-song" aria-pressed={choice === id} onClick={() => choose(id)}>
                        <PlayCircleOutlined />
                        <span><b>{title}</b><small>{description}</small></span>
                        {choice === id && <CheckOutlined />}
                    </button>)}
                    <label className="mt-4 block">Âm lượng · {volume}%</label>
                    <Slider ariaLabelForHandle="Âm lượng nhạc" value={volume} onChange={setVolume} />
                </> },
                { key:'youtube', label:'YouTube', children: <form onSubmit={e => { e.preventDefault(); if (source) choose('youtube'); }}>
                    <label htmlFor="wd-link">Liên kết video hoặc danh sách phát</label>
                    <Input id="wd-link" className="my-2" allowClear placeholder="https://www.youtube.com/…"
                        value={link} onChange={e => setLink(e.target.value)} status={link && !source ? 'error' : undefined}/>
                    <p className="mb-4 text-sm text-slate-600">{link && !source ? 'Hãy kiểm tra lại liên kết YouTube.' :
                        'Video sẽ tự phát khi mở. Nếu trình duyệt chặn, hãy nhấn nút phát trên video.'}</p>
                    <Button type="primary" block htmlType="submit" disabled={!source}>Mở trình phát</Button>
                </form> },
            ]}/>
            {error && <p role="alert">{error}</p>}
            {playing && <Button block className="mt-4" onClick={() => choose('')}>Tắt nhạc</Button>}
        </Modal>
    </>;
}
