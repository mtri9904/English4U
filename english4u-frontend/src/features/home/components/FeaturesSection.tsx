import { useEffect, useRef, useState } from 'react'
import { HOME_SKILLS } from '../constants/home.constants'

export function FeaturesSection() {
    return (
        <section id="features" className="home-skills container-app">
            <h2>Bốn kỹ năng, một mục tiêu <span>Band 7+</span></h2>
            <div className="skill-overview">
                {HOME_SKILLS.map(({ title, icon: Icon, description, color }) => (
                    <article key={title}>
                        <h3><Icon style={{ color }} />{title}</h3>
                        <p>{description}</p>
                    </article>
                ))}
            </div>
        </section>
    )
}

export function FadeIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
    const ref = useRef<HTMLDivElement>(null)
    const [visible, setVisible] = useState(false)
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect() } }, { threshold: 0.1 })
        obs.observe(el)
        return () => obs.disconnect()
    }, [])
    return (
        <div ref={ref} style={{ height: '100%', opacity: visible ? 1 : 0, transform: visible ? 'translateY(0)' : 'translateY(24px)', transition: `opacity 0.6s ease ${delay}ms, transform 0.6s cubic-bezier(0.4,0,0.2,1) ${delay}ms` }}>
            {children}
        </div>
    )
}
