import { Link } from 'react-router-dom'
import { LANDING_FOOTER_SECTIONS } from '../constants/home.constants'
import { Brand } from './LandingHeader'

export function LandingFooter() {
    return (
        <footer className="e4-footer">
            <div className="container-app">
                <div>
                    <Brand />
                    <p>Luyện thi IELTS cùng gia sư AI.</p>
                    <small>© 2026 English4U</small>
                </div>
                {Object.entries(LANDING_FOOTER_SECTIONS).map(([group, links]) => (
                    <nav key={group} aria-label={group}>
                        <strong>{group}</strong>
                        {links.map(link => <Link key={link.label} to={link.href}>{link.label}</Link>)}
                    </nav>
                ))}
            </div>
        </footer>
    )
}
