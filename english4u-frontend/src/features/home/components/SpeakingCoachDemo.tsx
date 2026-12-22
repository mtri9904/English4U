import { useState, useEffect, useRef } from 'react'
import { Modal } from 'antd'
import { AudioOutlined, PauseOutlined, CaretRightFilled, ReloadOutlined, ReadOutlined } from '@ant-design/icons'
import { LondonScene } from './LondonScene'
import { SpeakingExaminerModel } from '@/features/exam-taking/components/speaking/SpeakingExaminerModel'
import type { SpeakingVisemeCode } from '@/features/exam-taking/utils/speakingPlayback.utils'

type Status = 'ready' | 'speaking_prompt' | 'idle' | 'recording' | 'analyzing' | 'done'
// Microsoft David Desktop, rate -1. Cue times follow the 22.05 kHz WAV in milliseconds.
const question = "Let's talk about books. What kind of books do you like to read?"
const cues: [number, SpeakingVisemeCode, number][] = [
    [0, 'X', 0], [110, 'E', .30], [210, 'C', .25], [285, 'D', .10], [335, 'H', .12],
    [435, 'D', .11], [520, 'A', .36], [665, 'H', .08], [730, 'A', .14], [800, 'B', .36],
    [850, 'A', .28], [935, 'G', .23], [995, 'D', .12], [1050, 'B', .42], [1125, 'G', .34],
    [1305, 'H', .12], [1560, 'X', 0],
    // What kind of books
    [2504, 'G', .16], [2594, 'A', .22], [2665, 'D', .10], [2734, 'H', .10],
    [2819, 'A', .40], [2910, 'C', .19], [2970, 'D', .10], [3064, 'A', .12],
    [3134, 'F', .14], [3184, 'B', .40], [3264, 'G', .30], [3389, 'H', .09],
    // do you like to read?
    [3539, 'D', .12], [3624, 'G', .23], [3704, 'C', .13], [3789, 'G', .23],
    [3869, 'E', .19], [3954, 'A', .32], [4014, 'C', .15], [4064, 'H', .10],
    [4129, 'D', .12], [4194, 'G', .13], [4264, 'E', .26], [4354, 'C', .32],
    [4504, 'D', .10], [4649, 'X', 0],
]

// Peak samples of james-books.wav in equal time buckets.
const waveform = [4,18,30,20,18,22,31,20,23,31,28,11,25,27,8,13,13,4,4,4,4,4,4,4,4,4,4,16,30,23,19,32,30,25,20,21,29,14,16,21,20,20,22,32,26,11,19,25,21,17,6,4,4,4,4,4,4,4,4,4]

export function SpeakingCoachDemo() {
    const [status, setStatus] = useState<Status>('ready')
    const audio = useRef<HTMLAudioElement>(null)
    const [audioError, setAudioError] = useState(false)
    const [cue, setCue] = useState(cues[0])
    const [, viseme, level] = cue
    const [seconds, setSeconds] = useState(0)
    const [transcript, setTranscript] = useState(false)
    const played = useRef<HTMLDivElement>(null)
    const [isModelAvailable, setIsModelAvailable] = useState<boolean | null>(null)
    const preview = useRef<HTMLDivElement>(null)
    const [hasEntered, setHasEntered] = useState(false)

    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setHasEntered(true)
            } else {
                audio.current?.pause()
            }
        })
        observer.observe(preview.current!)
        return () => observer.disconnect()
    }, [])

    useEffect(() => {
        const player = audio.current
        const pauseWhenHidden = () => {
            if (document.hidden) player?.pause()
        }
        document.addEventListener('visibilitychange', pauseWhenHidden)
        return () => {
            document.removeEventListener('visibilitychange', pauseWhenHidden)
            player?.pause()
        }
    }, [])

    useEffect(() => {
        const player = audio.current
        if (!player || status !== 'speaking_prompt') return
        let frame: number
        let index = 0
        const update = () => {
            // Lead the sound slightly to allow for the damped motion of the jaw.
            const elapsed = player.currentTime * 1000 + 55
            if (played.current && player.duration) {
                played.current.style.width = (player.currentTime / player.duration * 100) + '%'
            }
            const previous = index
            if (elapsed < cues[index][0]) index = 0
            while (index + 1 < cues.length && cues[index + 1][0] <= elapsed) index++
            if (previous !== index) setCue(cues[index])
            frame = requestAnimationFrame(update)
        }
        update()
        return () => cancelAnimationFrame(frame)
    }, [status])

    useEffect(() => {
        if (status === 'recording') {
            const timer = setTimeout(() => {
                if (seconds >= 4) setStatus('analyzing')
                else setSeconds(seconds + 1)
            }, 1000)
            return () => clearTimeout(timer)
        }
        if (status === 'analyzing') {
            const timer = setTimeout(() => setStatus('done'), 800)
            return () => clearTimeout(timer)
        }
    }, [status, seconds])

    const playQuestion = () => {
        const player = audio.current
        if (!player) return
        setAudioError(false)
        if (player.error) player.load()
        window.speechSynthesis?.cancel()
        player.currentTime = 0
        player.play().catch(error => {
            if (error.name !== 'AbortError') setAudioError(true)
        })
    }

    const playing = status === 'speaking_prompt'
    const busy = status === 'recording' || status === 'analyzing'
    const playLabel = playing ? 'Dừng nghe' : status === 'ready' ? 'Nghe câu hỏi' : 'Phát lại'
    const bars = waveform.map((height, i) => <i key={i} style={{ height }} />)

    return (
        <div className="speaking-sample" id="speaking-coach">
            <audio ref={audio} src="/avatars/james-books.wav" preload="none"
                onPlaying={() => {
                    setAudioError(false)
                    setStatus('speaking_prompt')
                }}
                onPause={event => {
                    if (!event.currentTarget.ended) {
                        setCue(cues[0])
                        if (played.current) played.current.style.width = '0'
                        setStatus('ready')
                    }
                }}
                onEnded={() => {
                    setCue(cues[0])
                    setStatus('idle')
                }}
                onError={() => {
                    setCue(cues[0])
                    setStatus('ready')
                    setAudioError(true)
                }}
            />
            <div className="james-stage" ref={preview}>
                <LondonScene />
                {hasEntered && <SpeakingExaminerModel
                    activeViseme={viseme}
                    audioLevel={playing ? level : 0}
                    isPromptPlaying={playing}
                    isRecording={status === 'recording'}
                    onAvailabilityChange={setIsModelAvailable}
                />}
                <div className="james-name"><b>James</b>Giám khảo AI</div>
                {isModelAvailable !== true && <div className="james-loading" role="status">
                    {isModelAvailable === null ? 'Đang tải James…' : 'Chế độ chỉ nghe'}
                </div>}
                <button className="script-toggle" onClick={() => setTranscript(!transcript)}
                    aria-expanded={transcript} aria-controls="james-transcript" aria-label="Nội dung câu hỏi" title={transcript ? 'Ẩn câu hỏi' : 'Hiện câu hỏi'}>
                    <ReadOutlined />
                </button>
            </div>
            <div className="james-controls">
                <button type="button" className="james-play" disabled={busy}
                    onClick={() => playing ? audio.current?.pause() : playQuestion()}>
                    <span>{playing ? <PauseOutlined /> : status === 'ready' ? <CaretRightFilled /> : <ReloadOutlined />}</span>
                    {playLabel}
                </button>
                {!busy && status !== 'idle' && status !== 'done' ? <>
                    <div className="sound-wave" aria-hidden="true">
                        <div>{bars}</div><div ref={played}>{bars}</div>
                    </div>
                    <time dateTime="PT5.48S">0:05</time>
                </> : (
                    <button className="james-answer" disabled={status === 'analyzing'} onClick={() => {
                        if (status === 'recording') setStatus('analyzing')
                        else { setSeconds(0); setStatus('recording') }
                    }}>
                        <AudioOutlined />
                        {status === 'recording' ? 'Xem điểm mẫu (' + (5 - seconds) + 's)' :
                            status === 'analyzing' ? 'Đang tổng hợp…' : 'Mô phỏng trả lời'}
                    </button>
                )}
            </div>
            {/* Reserve the wrapped text height so both hero columns stay still. */}
            <p id="james-transcript" lang="en" className="james-text" style={{ visibility: transcript ? 'visible' : 'hidden' }}>
                {question}
            </p>
            {audioError && <p role="alert">Không phát được âm thanh. Hãy thử lại.</p>}
            {status === 'recording' && <small role="status">Bản mô phỏng không thu âm.</small>}
            <Modal open={status === 'done'} onCancel={() => setStatus('idle')} title="Nhận xét Speaking mẫu" footer={null}>
                <div className="demo-report">
                    <p>Đây là ví dụ minh họa. Trang chủ không ghi âm hay chấm giọng của bạn.</p>
                    <strong lang="en">{question}</strong>
                    <blockquote lang="en">Well, I really love reading science fiction books because they are very interesting. Actually, I read them almost every day.</blockquote>
                    <p>Thử thay “very interesting” bằng một lý do cụ thể, chẳng hạn “they let me imagine what life on other planets might be like”.</p>
                    <dl>{[['Phát âm', '7.5'], ['Độ trôi chảy', '7.0'], ['Từ vựng', '7.5'], ['Ngữ pháp', '7.0']].map(([label, score]) =>
                        <div key={label}><dt>{label}</dt><dd>{score}</dd></div>)}</dl>
                    <p>Tốc độ mẫu 125 từ/phút. Chú ý phát âm từ “interesting”.</p>
                    <button className="e4-primary" onClick={playQuestion}><ReloadOutlined /> Nghe lại câu hỏi</button>
                </div>
            </Modal>
        </div>
    )
}
