import { AuthField } from './AuthField'
import { ArrowRightOutlined, LoadingOutlined, MailOutlined } from '@ant-design/icons'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { App } from 'antd'
import { useRegisterMutation } from '../hooks/useAuthQueries'
import { SocialLogin } from './SocialLogin'

export function RegisterForm() {
    const { message } = App.useApp()
    const [formData, setFormData] = useState({
        displayName: '',
        email: '',
        password: '',
    })
    const [isRegistered, setIsRegistered] = useState(false)

    const registerMutation = useRegisterMutation()

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()

        if (!formData.email || !formData.password || !formData.displayName) {
            message.warning('Vui lòng điền đầy đủ thông tin.')
            return
        }

        registerMutation.mutate(formData, {
            onSuccess: (data: any) => {
                message.success(data.message || 'Đăng ký thành công!')
                setIsRegistered(true)
            },
            onError: (error: any) => {
                const errorMsg = error.response?.data?.message || 'Đăng ký thất bại. Vui lòng thử lại.'
                message.error(errorMsg)
            }
        })
    }

    if (isRegistered) {
        return (
            <div className="auth-success" role="status">
                <MailOutlined />
                <h1>Kiểm tra email</h1>
                <p>Mở liên kết đã gửi đến <strong>{formData.email}</strong> để kích hoạt tài khoản trước khi đăng nhập.</p>
                <Link to="/login" className="e4-primary">Quay lại đăng nhập</Link>
            </div>
        )
    }

    const pending = registerMutation.isPending
    return (
        <>
            <h1>Tạo tài khoản</h1>
            <p>Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
            <form className="auth-form" onSubmit={handleSubmit}>
                <AuthField name="name" value={formData.displayName}
                    onChange={displayName => setFormData({ ...formData, displayName })} />
                <AuthField name="email" value={formData.email}
                    onChange={email => setFormData({ ...formData, email })} />
                <AuthField name="password" newPassword value={formData.password}
                    onChange={password => setFormData({ ...formData, password })} />
                <button type="submit" className="e4-primary" disabled={pending}>
                    {pending ? 'Đang xử lý…' : 'Đăng ký'}
                    {pending ? <LoadingOutlined /> : <ArrowRightOutlined />}
                </button>
            </form>
            <SocialLogin />
        </>
    )
}
