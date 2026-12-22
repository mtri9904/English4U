import { Brand } from '../../home/components/LandingHeader'
import { LoginForm } from '../components/LoginForm'
import { RegisterForm } from '../components/RegisterForm'
import { ForgotForm } from '../components/ForgotForm'
import './auth.css'

export function LoginPage({ mode = 'login' }: { mode?: 'login' | 'register' | 'forgot' }) {
    return (
        <div className="auth-page">
            <header>
                <Brand />
            </header>
            <main>
                <aside className="auth-poster" aria-hidden="true">
                    <p>Luyện IELTS<br />cùng <span>gia sư AI
                        <svg viewBox="0 0 260 16"><path fill="#ffc458" d="M0 12Q120 -8 250 6l10 5Q143 4 4 16Z" /></svg>
                    </span></p>
                    <img className="block w-full flex-none" alt="" src="/images/study-desk.svg" />
                </aside>
                <section className="auth-panel">
                    {mode === 'login' && <LoginForm />}
                    {mode === 'register' && <RegisterForm />}
                    {mode === 'forgot' && <ForgotForm />}
                </section>
            </main>
        </div>
    )
}
