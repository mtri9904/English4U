import { useState } from 'react';
import { Segmented, Skeleton } from 'antd';
import { AudioOutlined, ArrowRightOutlined, RightOutlined, ThunderboltOutlined, FileSearchOutlined, FlagOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageErrorState } from '@/components';
import { useUserProfileQuery } from '@/features/students';
import { getSessionRunnerPath } from '@/features/exam-taking';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import { DashboardHeroBanner } from '../components/dashboard/DashboardHeroBanner';
import { DashboardSummaryStrip } from '../components/dashboard/DashboardSummaryStrip';
import { DashboardRadarCard } from '../components/dashboard/DashboardRadarCard';
import { useClientDashboardQuery } from '../hooks/useDashboardQueries';
import { WEEKLY_GOAL, skillMeta, statusLabelMap } from '../constants/client.constants';
import { getSkillKey } from '../utils/client.utils';
import '../components/dashboard/dashboard.css';

export function ClientDashboard() {
    const [filter, setFilter] = useState('all');
    const profile = useUserProfileQuery();
    const dashboard = useClientDashboardQuery();
    if (profile.isLoading || dashboard.isLoading) {
        return <div className="study-home" aria-busy="true"><Skeleton active paragraph={{ rows: 7 }} /></div>;
    }
    if (!dashboard.data) {
        return <PageErrorState title="Không thể tải trang chủ" subTitle="Vui lòng thử tải lại dữ liệu học tập."
            onRetry={() => { void profile.refetch(); void dashboard.refetch(); }} />;
    }

    const { activeSession, weakestSkill, summary, skillRows, radarData, recentActivities, fluencyTrend } = dashboard.data;
    const goal = summary.weeklyGoal > 0 ? summary.weeklyGoal : WEEKLY_GOAL;
    const visible = recentActivities.filter(item => filter === 'all' || item.status === filter);
    const latest = recentActivities.find(item => item.status === 'Completed');
    const name = profile.data?.displayName?.trim().split(/\s+/).pop() || 'bạn';

    return (
        <div className="study-home">
            <DashboardHeroBanner name={name} activeSession={activeSession} weakestSkill={weakestSkill} />
            <DashboardSummaryStrip summary={summary} />
            <section className="study-block">
                <div className="study-head">
                    <h2>Bài thi gần đây</h2>
                    <Link to="/app/my-exams">Xem tất cả <ArrowRightOutlined /></Link>
                </div>
                {recentActivities.length > 0 && (
                    <Segmented className="study-filter" aria-label="Lọc bài thi gần đây" value={filter} onChange={setFilter}
                        options={[
                            { value: 'all', label: 'Tất cả' },
                            { value: 'InProgress', label: 'Đang làm' },
                            { value: 'Completed', label: 'Hoàn thành' },
                        ]} />
                )}
                {recentActivities.length === 0 ? (
                    <div className="study-empty">
                        <FileSearchOutlined />
                        <strong>Bạn chưa có bài thi nào</strong>
                        <p>Các bài đang làm và kết quả đã chấm sẽ xuất hiện ở đây.</p>
                        <Link to="/app/practice">Khám phá kho đề <ArrowRightOutlined /></Link>
                    </div>
                ) : !visible.length ? (
                    <div className="study-empty">
                        <p>{filter === 'InProgress' ? 'Không có bài đang làm trong danh sách gần đây.' : 'Chưa có bài hoàn thành trong danh sách gần đây.'}</p>
                        <Link to="/app/my-exams">Mở Bài thi của tôi <ArrowRightOutlined /></Link>
                    </div>
                ) : visible.slice(0, 4).map(item => {
                    const { color, tint, icon, label } = skillMeta[getSkillKey(item.skillType)];
                    const resume = item.status === 'InProgress';
                    const path = resume ? getSessionRunnerPath(item.sessionId, item.skillType)
                        : '/app/sessions/' + item.sessionId + '/submit';
                    return (
                        <Link className="study-row study-recent" key={item.sessionId} to={path}>
                            <span className="study-icon" style={{ color, background: tint }}>{icon}</span>
                            <span className="study-title" title={item.examTitle}><span>{item.examTitle}</span>
                                <small>{label} · {formatDateTimeToMinute(item.completedAt) || item.completedAt}</small>
                            </span>
                            <strong className="study-status" data-status={item.status}>
                                {item.status === 'Completed' && item.bandScore != null
                                    ? item.bandScore.toFixed(1) + ' điểm'
                                    : item.status === 'Submitted' ? 'Đang chấm' : statusLabelMap[item.status] ?? item.status}
                            </strong>
                            <RightOutlined />
                        </Link>
                    );
                })}
            </section>
            <DashboardRadarCard skillRows={skillRows} radarData={radarData} />
            <section className="study-block">
                <div className="study-head">
                    <h2>Tốc độ nói</h2>
                    {fluencyTrend.length > 0 && <span>Từ/phút</span>}
                </div>
                {fluencyTrend.length === 0 ? (
                    <div className="study-speaking">
                        <div>
                            <strong>Bạn nói bao nhiêu từ mỗi phút?</strong>
                            <p>Hoàn thành một bài Speaking để xem tốc độ nói và so sánh với những lần luyện sau.</p>
                            <Link to="/app/practice?skill=SPEAKING">Luyện Speaking <ArrowRightOutlined /></Link>
                        </div>
                        <div className="study-sound" aria-hidden="true">
                            {[12,26,48,32,68,40,22].map((height,i) => <i key={i} style={{ height }} />)}
                            <AudioOutlined />
                            {[24,46,74,38,55,24,12].map((height,i) => <i key={i} style={{ height }} />)}
                        </div>
                    </div>
                ) : (
                    <ResponsiveContainer width="100%" height={205}>
                        <LineChart data={fluencyTrend} margin={{ top: 12, right: 18 }}>
                            <CartesianGrid vertical={false} stroke="#e7edf6" />
                            <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                            <YAxis width={36} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                            <Tooltip />
                            <Line dataKey="wpm" name="Từ/phút" stroke="#1756c9" strokeWidth={3} isAnimationActive={false} />
                        </LineChart>
                    </ResponsiveContainer>
                )}
            </section>
            <section className="study-block study-today">
                <div className="study-head"><h2>Gợi ý hôm nay</h2></div>
                {latest && (
                    <Link className="study-row" to={'/app/sessions/' + latest.sessionId + '/submit'}>
                        <FileSearchOutlined /><span>Xem lại nhận xét<small>{latest.examTitle}</small></span><RightOutlined />
                    </Link>
                )}
                <Link className="study-row" to="/app/flashcards">
                    <ThunderboltOutlined /><span>Ôn từ vựng<small>Chọn bộ flashcard của bạn</small></span><RightOutlined />
                </Link>
                <Link className="study-row" to="/app/practice">
                    <FlagOutlined /><span>{summary.completedThisWeek >= goal ? 'Luyện thêm một đề' : 'Tiếp tục luyện thi'}
                        <small>{summary.completedThisWeek}/{goal} bài đã hoàn thành</small></span><RightOutlined />
                </Link>
            </section>
        </div>
    );
}
