import { AuthField } from './AuthField'
import { ArrowRightOutlined, LoadingOutlined } from '@ant-design/icons'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SocialLogin } from './SocialLogin'
import { useLoginMutation } from '../hooks/useAuthQueries'
import { App } from 'antd'
import { consumeForcedLogoutReason } from '../utils/auth.utils'

export function LoginForm() {
    const { message } = App.useApp()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [keepLogged, setKeepLogged] = useState(false)
    const navigate = useNavigate()
    const loginMutation = useLoginMutation()

    useEffect(() => {
        const savedRemember = localStorage.getItem('remember_me') === 'true'
        if (savedRemember) {
            const savedEmail = localStorage.getItem('remembered_email') || ''
            const savedPassword = localStorage.getItem('remembered_password') || ''
            if (savedEmail) setEmail(savedEmail)
            if (savedPassword) setPassword(savedPassword)
            setKeepLogged(true)
        }

        const forcedLogoutReason = consumeForcedLogoutReason()
        if (forcedLogoutReason) {
            message.warning(forcedLogoutReason)
        }

        const params = new URLSearchParams(window.location.search)
        const status = params.get('status')
        const messageParam = params.get('message')

        if (status === 'success' && messageParam === 'activated') {
            message.success('Kích hoạt tài khoản thành công! Bạn có thể đăng nhập ngay.')
            window.history.replaceState({}, document.title, window.location.pathname)
        } else if (status === 'error' && messageParam === 'token_expired') {
            message.error('Liên kết kích hoạt đã hết hạn hoặc không hợp lệ. Vui lòng đăng ký lại.')
            window.history.replaceState({}, document.title, window.location.pathname)
        }
    }, [message])

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault()
        if (!email || !password) {
            message.warning('Vui lòng nhập email và mật khẩu!')
            return
        }
        loginMutation.mutate(
            { email, password },
            {
                onSuccess: (data) => {
                    localStorage.setItem('token', data.token)
                    localStorage.setItem('refreshToken', data.refreshToken)
                    localStorage.setItem('userId', data.userId)

                    if (keepLogged) {
                        localStorage.setItem('remember_me', 'true')
                        localStorage.setItem('remembered_email', email)
                        localStorage.setItem('remembered_password', password)
                    } else {
                        localStorage.removeItem('remember_me')
                        localStorage.removeItem('remembered_email')
                        localStorage.removeItem('remembered_password')
                    }

                    message.success('Đăng nhập thành công!')
                    navigate('/app')
                },
                onError: (error: unknown) => {
                    const err = error as { response?: { data?: { message?: string } } }
                    message.error(err?.response?.data?.message || 'Tài khoản hoặc mật khẩu không chính xác!')
                }
            }
        )
    }

    const pending = loginMutation.isPending
    return (
        <>
            <h1>Đăng nhập</h1>
            <p>Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
            <form className="auth-form" onSubmit={handleLogin}>
                <AuthField name="email" value={email} onChange={setEmail} />
                <AuthField name="password" value={password} onChange={setPassword} />
                <div className="auth-options">
                    <label>
                        <input type="checkbox" checked={keepLogged} onChange={event => setKeepLogged(event.target.checked)} />
                        Ghi nhớ đăng nhập
                    </label>
                    <Link to="/forgot-password">Quên mật khẩu?</Link>
                </div>
                <button type="submit" className="e4-primary" disabled={pending}>
                    {pending ? 'Đang xử lý…' : 'Đăng nhập'}
                    {pending ? <LoadingOutlined /> : <ArrowRightOutlined />}
                </button>
            </form>
            <SocialLogin />
        </>
    )
}
