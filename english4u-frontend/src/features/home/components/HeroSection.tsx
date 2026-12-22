import { ArrowDownOutlined, ArrowRightOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { isTokenExpired } from '@/apis/axios.instance'
import { ROUTE_PATHS } from '@/constants/route-paths'
import { SpeakingCoachDemo } from './SpeakingCoachDemo'

export function HeroSection() {
    const guest = isTokenExpired()
    return (
        <section className="home-hero container-app" aria-labelledby="home-title">
            <div className="hero-intro">
                <h1 id="home-title">Luyện IELTS<br />cùng <span>gia sư AI<svg aria-hidden="true" viewBox="0 0 330 20" preserveAspectRatio="none">
                    <path d="M3 16Q130 -8 320 6L328 12Q156 7 7 20Z" fill="#ffc458"/>
                </svg></span></h1>
                <p>Luyện cả bốn kỹ năng với đề thi IELTS, nhận góp ý cho từng bài nói và bài viết, theo dõi tiến bộ sau mỗi lần luyện tập.</p>
                <div className="hero-actions">
                    <Link className="e4-primary" to={guest ? ROUTE_PATHS.REGISTER : ROUTE_PATHS.APP_ROOT}>
                        {guest ? 'Bắt đầu học' : 'Vào học'} <ArrowRightOutlined />
                    </Link>
                    <a href="#tools">Thử công cụ <ArrowDownOutlined /></a>
                </div>
            </div>
            <SpeakingCoachDemo />
        </section>
    )
}
