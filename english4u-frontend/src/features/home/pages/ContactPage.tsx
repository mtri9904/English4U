import { EnvironmentOutlined, MailOutlined, PhoneOutlined, PlusOutlined, SendOutlined } from '@ant-design/icons'
import type { FormEvent } from 'react'
import { CONTACT_FAQ_LIST } from '../constants/home.constants'

const supportEmail = 'minhtritamm@gmail.com'

function composeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body = [
        data.get('message'), '', data.get('name'), data.get('email'), data.get('phone'),
    ].join('\r\n')
    window.location.href = `mailto:${supportEmail}?subject=${encodeURIComponent('Hỗ trợ học viên English4U')}&body=${encodeURIComponent(body)}`
}

export function ContactPage() {
    return (
        <div className="container-app e4-contact">
            <section className="public-split">
                <div>
                    <p className="public-label">Liên hệ English4U</p>
                    <h1>Bạn cần <span>hỗ trợ gì?</span></h1>
                    <p className="public-intro">Gặp khó khăn khi làm bài hoặc có câu hỏi về việc học? Hãy liên hệ với đội ngũ English4U.</p>
                    <address>
                        <div><MailOutlined /><div><strong>Email</strong>
                            <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
                        </div></div>
                        <div><PhoneOutlined /><div><strong>Điện thoại</strong>
                            <a href="tel:0559547091">0559547091</a>
                        </div></div>
                        <div><EnvironmentOutlined /><div><strong>Trụ sở chính</strong>
                            Sẽ cập nhật trong tương lai.
                        </div></div>
                    </address>
                </div>
                <form onSubmit={composeEmail}>
                    <h2>Để lại lời nhắn</h2>
                    <label>Họ và tên<input name="name" autoComplete="name" placeholder="Nguyễn Văn A" required /></label>
                    <label>Số điện thoại (tùy chọn)<input name="phone" type="tel" autoComplete="tel" placeholder="090 123 4567" /></label>
                    <label>Email<input name="email" type="email" autoComplete="email" placeholder="ban@example.com" required /></label>
                    <label>Lời nhắn<textarea name="message" rows={4} placeholder="Mình cần hỗ trợ về…" required /></label>
                    <button className="e4-primary">Soạn email <SendOutlined /></button>
                    <small>Thư sẽ mở trong ứng dụng email để bạn kiểm tra và gửi.</small>
                </form>
            </section>
            <section className="public-columns">
                <h2>Câu hỏi <span>thường gặp</span></h2>
                <div>
                    {CONTACT_FAQ_LIST.map(faq => (
                        <details key={faq.question}>
                            <summary>{faq.question} <PlusOutlined /></summary>
                            <p>{faq.answer}</p>
                        </details>
                    ))}
                </div>
            </section>
        </div>
    )
}
