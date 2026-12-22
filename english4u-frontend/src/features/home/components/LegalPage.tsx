import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DownOutlined } from '@ant-design/icons'

interface LegalPageProps {
    title: string
    subtitle: string
    intro: ReactNode
    summary?: ReactNode
    sections: { title: string; translation: string; content: ReactNode }[]
}

export function LegalPage({ title, subtitle, intro, summary, sections }: LegalPageProps) {
    const article = useRef<HTMLElement>(null)
    const [active, setActive] = useState(0)
    const [expanded, setExpanded] = useState(false)

    useEffect(() => {
        const headings = Array.from(article.current!.querySelectorAll('h2'))
        function update() {
            const next = headings.findIndex(h => h.getBoundingClientRect().top > 150)
            setActive(next < 0 ? headings.length - 1 : Math.max(0, next - 1))
        }
        update()
        window.addEventListener('scroll', update, { passive: true })
        return () => window.removeEventListener('scroll', update)
    }, [])

    return (
        <div className="container-app e4-legal">
            <header>
                <div className="public-label">{subtitle}</div>
                <h1>{title}</h1>
                {intro}
            </header>
            <div className="public-columns">
                <nav aria-label="Mục lục">
                    <strong>Mục lục</strong>
                    <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Mục lục <DownOutlined /></button>
                    <ol>
                        {sections.map(({ title }, i) => (
                            <li key={title}>
                                <a href={`#muc-${i + 1}`} aria-current={active === i ? 'location' : undefined}
                                    onClick={() => setExpanded(false)}>
                                    <b>0{i + 1}</b> {title}
                                </a>
                            </li>
                        ))}
                    </ol>
                </nav>
                <article ref={article}>
                    {summary}
                    {sections.map(({ title, translation, content }, i) => (
                        <section key={title}>
                            <h2 id={`muc-${i + 1}`} tabIndex={-1}>{i + 1}. {title}</h2>
                            <small>{translation}</small>
                            {content}
                        </section>
                    ))}
                </article>
            </div>
        </div>
    )
}
