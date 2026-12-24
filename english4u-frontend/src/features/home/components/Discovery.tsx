import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRightOutlined, BookOutlined, SoundOutlined, PlayCircleFilled, SoundFilled } from '@ant-design/icons'
import { isTokenExpired } from '@/apis/axios.instance'
import { ROUTE_PATHS } from '@/constants/route-paths'
import '../pages/discovery.css'

const voices = [
    { code: 'us', name: 'Mỹ', x: '23%', y: '32%', author: 'Nail123Real', file: 'LL-Q1860_(eng)-Nail123Real-water.wav' },
    { code: 'uk', name: 'Anh', x: '49%', y: '21%', author: 'Back ache', file: 'LL-Q1860_(eng)-Back_ache-water.wav' },
    { code: 'au', name: 'Úc', x: '87%', y: '77%', author: 'Alofi Niue', file: 'Water_-_pronunciation_in_Australian_English_(2026).wav' },
]

export function AccentMap() {
    const player = useRef<HTMLAudioElement>(null)
    const [voice, select] = useState(voices[0])
    const [playing, setPlaying] = useState(false)
    const [error, setError] = useState(false)
    function play(v: typeof voice) {
        const audio = player.current!
        select(v)
        setError(false)
        audio.src = '/audio/water-' + v.code + '.wav'
        audio.play().catch(e => {
            if (e.name !== 'AbortError') {
                setPlaying(false)
                setError(true)
            }
        })
    }
    return (
        <section className="container-app discovery accents" aria-labelledby="accent-title">
            <div>
                <h2 id="accent-title">Một từ, <span>ba giọng đọc</span></h2>
                <p>Chọn một địa điểm để nghe cách đọc <strong lang="en">water</strong>. Bạn nghe thấy âm /r/ ở cuối từ trong bản thu nào?</p>
                <div className="discovery-options">
                    {voices.map(v => <button key={v.code} aria-pressed={v === voice} onClick={() => play(v)}>
                        {v === voice && playing ? <SoundFilled /> : <PlayCircleFilled />} {v.name}
                    </button>)}
                </div>
                <audio ref={player} onPlaying={() => setPlaying(true)} onEnded={() => setPlaying(false)} />
                {error && <p role="alert">Chưa phát được âm thanh. Bạn bấm lại để thử nhé.</p>}
                <small>Giọng {voice.name} · <a href={'https://commons.wikimedia.org/wiki/File:' + voice.file} target="_blank" rel="noreferrer">{voice.author}</a> · {voice.code === 'uk'
                    ? <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> : 'CC0'}</small>
            </div>
            <div className="accent-map">
                {voices.map(v => <button key={v.code} style={{ left: v.x, top: v.y }} aria-label={'Nghe giọng ' + v.name}
                    aria-pressed={v === voice} onClick={() => play(v)}><span>{v.name}</span></button>)}
            </div>
        </section>
    )
}

const topics = [
    { word: 'environment', name: 'Môi trường', items: [
        ['protect', '/prəˈtekt/', 'protect the environment', 'bảo vệ môi trường', 'We can protect the environment by reducing waste.'],
        ['natural', '/ˈnætʃrəl/', 'natural environment', 'môi trường tự nhiên', 'Tourism can damage the natural environment.'],
        ['preserve', '/prɪˈzɜːv/', 'preserve the environment', 'gìn giữ môi trường', 'Local communities help preserve the environment.'],
        ['urban', '/ˈɜːbən/', 'urban environment', 'môi trường đô thị', 'Trees cool the urban environment.'],
    ] },
    { word: 'education', name: 'Giáo dục', items: [
        ['higher', '/ˈhaɪə/', 'higher education', 'giáo dục đại học', 'Scholarships open doors to higher education.'],
        ['access', '/ˈækses/', 'access to education', 'cơ hội tiếp cận giáo dục', 'Better transport improves access to education.'],
        ['primary', '/ˈpraɪməri/', 'primary education', 'giáo dục tiểu học', 'Reading is a key part of primary education.'],
        ['invest', '/ɪnˈvest/', 'invest in education', 'đầu tư vào giáo dục', 'Governments should invest in education.'],
    ] },
    { word: 'technology', name: 'Công nghệ', items: [
        ['adopt', '/əˈdɒpt/', 'adopt new technology', 'áp dụng công nghệ mới', 'Small farms are starting to adopt new technology.'],
        ['digital', '/ˈdɪdʒɪtəl/', 'digital technology', 'công nghệ số', 'Digital technology connects remote classrooms.'],
        ['rely', '/rɪˈlaɪ/', 'rely on technology', 'phụ thuộc vào công nghệ', 'Do we rely on technology too much?'],
        ['assistive', '/əˈsɪstɪv/', 'assistive technology', 'công nghệ hỗ trợ', 'Assistive technology helps students read independently.'],
    ] },
]

export function WordMap() {
    const [topic, choose] = useState(topics[0])
    const [index, select] = useState(0)
    const [word, ipa, phrase, meaning, example] = topic.items[index]
    const audio = useRef<HTMLAudioElement>(null)
    const [speaking, setSpeaking] = useState('')
    const [failed, setFailed] = useState(false)

    function pronounce(label: string) {
        const player = audio.current!
        player.src = '/audio/words/' + label + '.wav'
        setSpeaking(label)
        setFailed(false)
        player.play().catch(error => {
            if (error.name !== 'AbortError' && player.src.endsWith('/' + label + '.wav')) {
                setSpeaking('')
                setFailed(true)
            }
        })
    }

    const guest = isTokenExpired()
    const start = example.toLowerCase().indexOf(phrase)
    return (
        <section className="container-app discovery words" aria-labelledby="words-title">
            <header>
                <div>
                    <h2 id="words-title">Học từ theo <span>cụm</span></h2>
                    <p>Bấm vào từng từ để nghe phát âm và khám phá cách dùng.</p>
                </div>
                <div className="discovery-options" role="group" aria-label="Chủ đề từ vựng">
                    {topics.map(t => (
                        <button key={t.word} aria-pressed={t === topic} onClick={() => { audio.current?.pause(); setSpeaking(''); setFailed(false); choose(t); select(0) }}>
                            {t.name}
                        </button>
                    ))}
                </div>
            </header>
            <audio ref={audio} onEnded={() => setSpeaking('')} />
            <div className="word-map" style={{ backgroundImage: 'url(/images/words-' + topic.word + '.svg)' }} lang="en" key={topic.word}>
                <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
                    {['M50 50 C50 18 36 20 22 20', 'M50 50 C50 18 64 20 78 20',
                      'M50 50 C50 82 36 80 22 80', 'M50 50 C50 82 64 80 78 80'].map((d, i) => (
                        <path key={d} d={d} vectorEffect="non-scaling-stroke" className={index === i ? 'selected' : ''} />
                    ))}
                </svg>
                {topic.items.map(([label], i) => (
                    <button key={label} aria-pressed={index === i} onClick={() => { select(i); pronounce(label) }}>
                        {label}{speaking === label ? <SoundFilled /> : <SoundOutlined />}
                    </button>
                ))}
                <button className="word-root" onClick={() => pronounce(topic.word)}>
                    {topic.word}{speaking === topic.word ? <SoundFilled /> : <SoundOutlined />}
                </button>
            </div>
            <div className="word-detail">
                {failed && <p role="alert">Chưa phát được âm thanh. Bấm lại để thử nhé.</p>}
                <div aria-live="polite" aria-atomic="true">
                    <div className="word-example" key={phrase}>
                        <small lang="en"><b>{word}</b> {ipa}
                            <button className="word-replay" aria-label={`Nghe lại ${word}`} onClick={() => pronounce(word)}><SoundOutlined /></button>
                        </small>
                        <h3 lang="en">{phrase}</h3>
                        <p>{meaning}</p>
                        <blockquote lang="en">
                            {start < 0 ? example : <>{example.slice(0, start)}<mark>{example.slice(start, start + phrase.length)}</mark>{example.slice(start + phrase.length)}</>}
                        </blockquote>
                    </div>
                </div>
                <Link className="tool-action" to={guest ? ROUTE_PATHS.LOGIN : ROUTE_PATHS.APP_FLASHCARDS}>
                    <BookOutlined />{guest ? 'Đăng nhập để học Flashcard' : 'Mở Flashcard'} <ArrowRightOutlined />
                </Link>
                <a className="word-credit" href="/audio/words/credits.txt" target="_blank" rel="noreferrer">Nguồn phát âm · Wikimedia Commons</a>
            </div>
        </section>
    )
}
