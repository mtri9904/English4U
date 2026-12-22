import { ArrowRightOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { ROUTE_PATHS } from '@/constants/route-paths'
import { LondonScene } from '../components/LondonScene'

export function AboutPage() {
    return (
        <div className="container-app e4-about">
            <section className="public-split">
                <div>
                    <p className="public-label">Về English4U</p>
                    <h1>Để mỗi người Việt<br /> tự tin <span>nói tiếng Anh</span></h1>
                    <p className="public-intro">English4U là nơi bạn luyện cả bốn kỹ năng IELTS, nhận góp ý cho từng bài làm và tự chọn nhịp học phù hợp với mình.</p>
                    <Link className="e4-primary" to={ROUTE_PATHS.REGISTER}>Bắt đầu học <ArrowRightOutlined /></Link>
                </div>
                <div className="about-print" aria-hidden="true">
                    <LondonScene />
                    <svg viewBox="0 0 560 410" fill="none">
                        <path d="M-5 196C88 213 187 68 263 117C322 157 220 182 251 116C278 62 345 92 392 76" stroke="#21549c" strokeWidth="3" strokeDasharray="7 7"/>
                        <path d="M365 61L478 32L407 114L400 83Z" fill="white"/>
                        <path d="M400 83L478 32L388 76L383 104Z" fill="#1756c9"/>
                        <path d="M383 104L402 92L400 83Z" fill="#103674"/>
                    </svg>
                </div>
            </section>
            <section className="public-columns">
                <h2>Vì sao có <span>English4U?</span></h2>
                <div>
                    <p>Học một mình, bạn có thể đối chiếu đáp án sau một bài đọc. Nhưng làm sao biết câu trả lời Speaking đã đủ rõ ý, hay đoạn mở bài Writing đã đi đúng trọng tâm?</p>
                    <p>Đó là lý do chúng tôi đưa phản hồi của AI vào từng buổi luyện tập. Bạn có thể nghe lại câu hỏi của James, thử diễn đạt theo cách khác và xem mình tiến bộ ở đâu qua các lần làm bài.</p>
                    <p>Chúng tôi muốn người học ở mọi vùng miền đều có thể luyện tiếng Anh thường xuyên, từ một bài báo đọc trên đường đi học đến một buổi thi thử IELTS tại nhà.</p>
                    <Link to={ROUTE_PATHS.NEWS}>Đọc báo tiếng Anh <ArrowRightOutlined /></Link>
                </div>
            </section>
        </div>
    )
}
