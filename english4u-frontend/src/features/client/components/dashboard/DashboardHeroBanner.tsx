import { ArrowRightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { getSessionRunnerPath } from '@/features/exam-taking';
import { skillMeta } from '../../constants/client.constants';
import type { ClientDashboardDto } from '../../types/dashboard.types';
import { getSkillKey } from '../../utils/client.utils';

interface Props extends Pick<ClientDashboardDto, 'activeSession' | 'weakestSkill'> {
    name: string;
}

export function DashboardHeroBanner({ name, activeSession, weakestSkill }: Props) {
    const skill = weakestSkill ? getSkillKey(weakestSkill) : null;
    const path = activeSession
        ? getSessionRunnerPath(activeSession.sessionId, activeSession.skillType)
        : skill ? '/app/practice?skill=' + skill : '/app/practice';

    return (
        <section className="study-welcome">
            <img src="/images/summit.svg" alt="" />
            <div>
                <h1>Chào <span>{name}!</span></h1>
                {activeSession ? (
                    <p><strong>{activeSession.examTitle}</strong><br />
                        Đã trả lời {activeSession.answeredQuestions}/{activeSession.totalQuestions} câu
                    </p>
                ) : (
                    <p>{skill ? `Hôm nay, hãy luyện thêm ${skillMeta[skill].label} để cải thiện điểm trung bình.`
                        : 'Chọn một bài luyện IELTS để bắt đầu buổi học hôm nay.'}</p>
                )}
                <Link to={path}>
                    {activeSession ? 'Tiếp tục làm bài' : skill ? 'Luyện ' + skillMeta[skill].label : 'Chọn bài luyện'}
                    <ArrowRightOutlined />
                </Link>
            </div>
        </section>
    );
}
