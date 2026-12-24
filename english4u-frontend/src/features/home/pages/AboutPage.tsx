import { ArrowRightOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { ROUTE_PATHS } from '@/constants/route-paths'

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
                <img className="about-print" src="/images/about-speaking.webp" width="1448" height="1086" alt="" />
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
