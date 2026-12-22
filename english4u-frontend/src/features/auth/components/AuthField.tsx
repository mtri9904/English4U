import { useState } from 'react'
import { EyeInvisibleOutlined, EyeOutlined, LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons'

const fields = {
    name: ['Họ và tên', 'Nguyễn Minh Anh', UserOutlined],
    email: ['Email', 'ban@example.com', MailOutlined],
    password: ['Mật khẩu', 'Nhập mật khẩu', LockOutlined],
} as const

interface AuthFieldProps {
    name: keyof typeof fields
    value: string
    onChange: (value: string) => void
    newPassword?: boolean
}

export function AuthField({ name, value, onChange, newPassword }: AuthFieldProps) {
    const [visible, setVisible] = useState(false)
    const [label, placeholder, Icon] = fields[name]
    const password = name === 'password'
    return (
        <div className="auth-field">
            <label htmlFor={name}>{label}</label>
            <div>
                <Icon aria-hidden />
                <input id={name} name={name} placeholder={placeholder} required
                    autoComplete={password ? (newPassword ? 'new-password' : 'current-password') : name}
                    type={password && !visible ? 'password' : name === 'email' ? 'email' : 'text'}
                    value={value} onChange={event => onChange(event.target.value)} />
                {password && (
                    <button type="button" aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        onClick={() => setVisible(!visible)}>
                        {visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    </button>
                )}
            </div>
        </div>
    )
}
