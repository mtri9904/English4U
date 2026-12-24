import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    ArrowRightOutlined, BarChartOutlined, BookOutlined,
    CheckCircleOutlined, CustomerServiceOutlined, LeftOutlined, PlayCircleFilled, RightOutlined,
    SwapOutlined,
} from '@ant-design/icons'
import { isTokenExpired } from '@/apis/axios.instance'
import { ROUTE_PATHS as paths } from '@/constants/route-paths'
import { HOME_SKILLS } from '../constants/home.constants'

const tools = [
    { title: 'Flashcard', icon: BookOutlined, preview: Flashcards, path: paths.APP_FLASHCARDS,
        description: 'Lật thẻ để nhớ nghĩa, rồi xem cách dùng từ trong một câu tiếng Anh.' },
    { title: 'Nghe chép chính tả', icon: CustomerServiceOutlined, preview: Dictation, path: paths.APP_DICTATION,
        description: 'Nghe từng câu, gõ lại những gì bạn nghe được và đối chiếu với bản gốc.' },
    { title: 'Tiến độ học tập', icon: BarChartOutlined, preview: Progress, path: paths.APP_PROGRESS,
        description: 'So sánh điểm từng kỹ năng và xem lại lịch sử làm bài để chọn nội dung ôn tiếp.' },
]

export function StudentTools() {
    const [active, setActive] = useState(tools[0])
    const Preview = active.preview
    const guest = isTokenExpired()
    return (
        <section id="tools" className="student-tools" aria-labelledby="tools-title">
            <div className="container-app">
                <div className="tool-layout">
                    <div>
                        <h2 id="tools-title">Góc học thử</h2>
                        <p>Chọn một bài tập ngắn để bắt đầu.</p>
                        <div className="tool-choices">
                            {tools.map(tool => (
                                <button key={tool.title} onClick={() => setActive(tool)}
                                    aria-pressed={tool === active} aria-controls="tool-preview">
                                    <tool.icon />
                                    <span>{tool.title}<small>{tool.description}</small></span>
                                    <RightOutlined />
                                </button>
                            ))}
                        </div>
                    </div>
                    <div id="tool-preview" aria-label={active.title} role="region">
                        <p className="mobile-description">{active.description}</p>
                        <Preview />
                        <Link className="tool-action" to={guest ? paths.LOGIN : active.path}>
                            {guest ? 'Đăng nhập để học' : 'Mở ' + active.title} <ArrowRightOutlined />
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    )
}

const words = [
    ['adapt', 'động từ', '/əˈdæpt/', 'thích nghi', 'People adapt to new environments.'],
    ['sustainable', 'tính từ', '/səˈsteɪ.nə.bəl/', 'bền vững', 'Cycling is a sustainable way to travel.'],
    ['conserve', 'động từ', '/kənˈsɜːv/', 'bảo tồn', 'We need to conserve natural resources.'],
]

function Flashcards() {
    const [index, setIndex] = useState(0)
    const [back, setBack] = useState(false)
    const [word, kind, pronunciation, meaning, example] = words[index]
    function move(step: number) {
        setBack(false)
        setIndex((index + step + words.length) % words.length)
    }
    return (
        <div className="tool-sample">
            <div className="flex items-center justify-between gap-3">
                <strong>Chủ đề môi trường</strong>
                <span className="shrink-0 text-sm text-slate-600 tabular-nums" aria-live="polite">Thẻ {index + 1}/{words.length}</span>
            </div>
            <button className="sample-card" onClick={() => setBack(value => !value)}>
                <span key={word} className="sample-turn" data-back={back}>
                    <span className="sample-face" aria-hidden={back}>
                        <span className="sample-kind">{kind}</span>
                        <b lang="en">{word}</b>
                        <span lang="en">{pronunciation}</span>
                        <small><SwapOutlined /> Lật thẻ</small>
                    </span>
                    <span className="sample-face sample-back" aria-hidden={!back}>
                        <b>{meaning}</b>
                        <span lang="en">{example}</span>
                        <small><SwapOutlined /> Xem lại từ</small>
                    </span>
                </span>
            </button>
            <div className="sample-controls">
                <button aria-label="Thẻ trước" onClick={() => move(-1)}><LeftOutlined /></button>
                <span className="flex items-center gap-2" aria-hidden="true">
                    {words.map(([id], i) => <span key={id} className={i === index ? 'h-2 w-6 rounded-full bg-blue-700' : 'size-2 rounded-full bg-slate-300'} />)}
                </span>
                <button aria-label="Thẻ tiếp theo" onClick={() => move(1)}><RightOutlined /></button>
            </div>
        </div>
    )
}

const sentence = 'The library closes at six on Friday.'
const normalize = (text: string) => text.toLowerCase().replace(/[.!?]/g, '').trim().replace(/\s+/g, ' ')

function Dictation() {
    const [answer, setAnswer] = useState('')
    const [show, setShow] = useState(false)
    const [failed, setFailed] = useState(!window.speechSynthesis || !window.SpeechSynthesisUtterance)
    useEffect(() => () => window.speechSynthesis?.cancel(), [])
    function play() {
        document.querySelector<HTMLAudioElement>('#speaking-coach audio')?.pause()
        window.speechSynthesis.cancel()
        const voice = new SpeechSynthesisUtterance(sentence)
        voice.lang = 'en-GB'
        voice.rate = 0.85
        voice.onerror = event => {
            if (!['interrupted', 'canceled'].includes(event.error)) setFailed(true)
        }
        window.speechSynthesis.speak(voice)
    }
    return (
        <div className="tool-sample">
            <strong>Nghe và viết lại một câu</strong>
            {failed ? <p>Trình duyệt chưa phát được giọng đọc. Bạn có thể xem câu mẫu bên dưới.</p> :
                <button className="sample-play" onClick={play}><PlayCircleFilled /> Nghe câu mẫu</button>}
            <textarea rows={3} value={answer} placeholder="Nhập câu tiếng Anh bạn nghe được…"
                aria-label="Câu trả lời" onChange={e => { setAnswer(e.target.value); setShow(false) }} />
            <button className="sample-check" onClick={() => setShow(!show)}>
                {show ? 'Ẩn đáp án' : answer.trim() ? 'Kiểm tra' : 'Xem đáp án'}
            </button>
            {show && <div role="status">
                {normalize(answer) === normalize(sentence) ? <strong><CheckCircleOutlined /> Chính xác!</strong> : 'Câu gốc'}
                <p>{sentence}</p>
            </div>}
        </div>
    )
}

function Progress() {
    const scores = [7.5, 6, 7, 6.5]
    return (
        <div className="tool-sample">
            <strong>Điểm theo kỹ năng · Ví dụ minh họa</strong>
            {HOME_SKILLS.map(({ title, color, icon: Icon }, i) => (
                <div key={title} className="sample-score">
                    <Icon style={{ color }} />{title}<b>{scores[i].toFixed(1)} / 9</b>
                    <div><div style={{ width: scores[i] / 9 * 100 + '%', background: color }} /></div>
                </div>
            ))}
        </div>
    )
}
