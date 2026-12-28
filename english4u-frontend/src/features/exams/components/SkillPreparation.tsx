import { AudioOutlined, CustomerServiceOutlined, PauseOutlined } from '@ant-design/icons';
import { Button, Slider } from 'antd';
import { useEffect, useRef, useState } from 'react';
import type { PracticeExamDetailDto } from '../types/exam.types';
import { normalizeSkillToken } from '../utils/exam.utils';
import { skillMeta } from './PracticeSkills';

function SoundCheck({ microphone, ink }: { microphone: boolean; ink: string }) {
    const cleanup = useRef<(() => void) | null>(null);
    const [running, setRunning] = useState(false);
    const [hint, setHint] = useState('');
    const meter = useRef<HTMLDivElement>(null);

    useEffect(() => () => cleanup.current?.(), []);

    async function test() {
        if (cleanup.current) {
            cleanup.current();
            setRunning(false);
            setHint('');
            return;
        }
        let stream: MediaStream | undefined;
        let audio: AudioContext | undefined;
        let timer = 0;
        let frame = 0;
        const stop = () => {
            cleanup.current = null;
            window.clearTimeout(timer);
            cancelAnimationFrame(frame);
            stream?.getTracks().forEach(track => track.stop());
            void audio?.close();
            if (meter.current) meter.current.style.transform = 'scaleX(0)';
        };
        cleanup.current = stop;
        const finish = (text: string) => {
            if (cleanup.current !== stop) return;
            stop();
            setRunning(false);
            setHint(text);
        };
        setRunning(true);
        setHint(microphone ? 'Đang chờ quyền dùng micro…' : 'Đang phát âm thử…');
        try {
            const context = new AudioContext();
            audio = context;
            await context.resume();
            if (cleanup.current !== stop) return;
            if (!microphone) {
                const tone = context.createOscillator();
                const volume = context.createGain();
                tone.connect(volume).connect(context.destination);
                tone.frequency.value = 440;
                const start = context.currentTime;
                volume.gain.setValueAtTime(0, start);
                volume.gain.linearRampToValueAtTime(0.08, start + 0.08);
                volume.gain.linearRampToValueAtTime(0, start + 1.2);
                tone.onended = () => finish('Nếu chưa nghe thấy, hãy kiểm tra âm lượng và thiết bị đầu ra.');
                tone.start();
                tone.stop(start + 1.2);
                return;
            }
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            if (cleanup.current !== stop) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            const analyser = context.createAnalyser();
            context.createMediaStreamSource(stream).connect(analyser);
            analyser.fftSize = 1024;
            const samples = new Float32Array(analyser.fftSize);
            let detected = false;
            setHint('Hãy nói một câu. Micro tự tắt sau 8 giây.');
            const update = () => {
                analyser.getFloatTimeDomainData(samples);
                const rms = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
                if (rms > 0.01) detected = true;
                if (meter.current) meter.current.style.transform = 'scaleX(' + Math.min(1, rms * 10) + ')';
                frame = requestAnimationFrame(update);
            };
            update();
            timer = window.setTimeout(() => finish(detected ? 'Đã nhận âm thanh. Micro đã tắt.' : 'Âm thanh quá nhỏ. Hãy kiểm tra micro và thử lại.'), 8000);
        } catch {
            finish(microphone ? 'Không mở được micro. Hãy kiểm tra quyền truy cập và thiết bị.' : 'Không phát được âm thử. Hãy kiểm tra cài đặt âm thanh.');
        }
    }

    return <div style={{ color: ink }}>
        <h2 className="text-lg font-bold">{microphone ? 'Kiểm tra micro' : 'Thử âm thanh'}</h2>
        <p className="my-2 text-slate-600">{microphone ? 'Nói thử để xem mức âm lượng. Âm thanh chỉ được đo trên thiết bị, không lưu bản ghi.' : 'Đeo tai nghe, đặt âm lượng nhỏ rồi phát âm thử để chỉnh mức nghe vừa đủ.'}</p>
        {microphone && <div className="my-4 h-3 overflow-hidden rounded-full bg-white">
            <div ref={meter} className="h-full origin-left bg-emerald-600" style={{ transform: 'scaleX(0)' }} />
        </div>}
        <Button size="large" className="mt-2" icon={running ? <PauseOutlined /> : microphone ? <AudioOutlined /> : <CustomerServiceOutlined />} onClick={test}>
            {running ? 'Dừng thử' : microphone ? 'Thử micro' : 'Phát âm thử'}
        </Button>
        <div role="status" className="mt-2 text-sm text-slate-700 empty:hidden">{hint}</div>
    </div>;
}

function WritingPlan({ minutes }: { minutes: number }) {
    const [first, setFirst] = useState(Math.max(1, Math.round(minutes / 3)));
    return <>
        <h2 className="text-lg font-bold">Chia thời gian viết</h2>
        <div className="mt-3 flex justify-between gap-2 font-semibold">
            <span>Task 1 · {first} phút</span><span>Task 2 · {minutes - first} phút</span>
        </div>
        <Slider ariaLabelForHandle="Số phút dự kiến cho Task 1" min={1} max={minutes - 1} value={first} onChange={setFirst}
            styles={{ track: { background: '#c45810' }, rail: { background: '#f8bf5d' } }} />
        <p className="text-sm text-slate-700">Kéo để lên kế hoạch. Đồng hồ vẫn tính chung cho cả hai bài.</p>
    </>;
}

export function SkillPreparation({ exam, skill }: { exam: PracticeExamDetailDto; skill: string }) {
    const theme = skillMeta(skill);
    const minutes = exam.durationMinutes ?? 0;
    const sections = exam.sections.filter(section => normalizeSkillToken(section.skillType) === skill);
    const passages = sections.reduce((sum, section) => sum + section.readingPassageCount, 0);
    const tasks = sections.reduce((sum, section) => sum + section.writingTaskCount, 0);
    const content = () => {
        if (skill === 'LISTENING' || skill === 'SPEAKING') return <SoundCheck microphone={skill === 'SPEAKING'} ink={theme.ink} />;
        if (skill === 'WRITING' && tasks === 2 && minutes > 2) return <WritingPlan minutes={minutes} />;
        if (skill === 'READING' && passages > 0 && minutes >= passages) {
            const end = (index: number) => Math.round(index * minutes / passages);
            return <>
                <h2 className="text-lg font-bold">Mốc thời gian gợi ý</h2>
                <ol className="mt-3 flex flex-wrap gap-1">
                    {Array.from({ length: passages }, (_, index) => (
                        <li className="min-w-28 flex-1 border-t-4 border-blue-500 pt-2" key={index}>
                            <strong>Bài đọc {index + 1}</strong>
                            <div className="text-slate-700">Phút {end(index)}–{end(index + 1)}</div>
                        </li>
                    ))}
                </ol>
            </>;
        }
        return null;
    };
    const plan = content();
    return plan && <section className="min-w-0 rounded-2xl p-5 sm:p-6" style={{ background: theme.background, color: theme.ink }}>{plan}</section>;
}
