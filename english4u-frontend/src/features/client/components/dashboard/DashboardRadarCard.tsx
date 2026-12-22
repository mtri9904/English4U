import { useState } from 'react';
import { Segmented } from 'antd';
import { RightOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts';
import { CLIENT_SKILLS, skillMeta } from '../../constants/client.constants';
import type { ClientDashboardDto } from '../../types/dashboard.types';

export function DashboardRadarCard({ skillRows, radarData }: Pick<ClientDashboardDto, 'skillRows' | 'radarData'>) {
    const [showChart, setShowChart] = useState(false);
    return (
        <section className="study-block">
            <div className="study-head">
                <h2>Bốn kỹ năng</h2>
                <Segmented options={['Điểm TB', 'Radar']} value={showChart ? 'Radar' : 'Điểm TB'}
                    onChange={value => setShowChart(value === 'Radar')} />
            </div>
            {showChart ? (
                skillRows.some(row => row.averageBand != null) && radarData.length ? (
                    <ResponsiveContainer width="100%" height={250}>
                        <RadarChart data={radarData} outerRadius="57%">
                            <PolarGrid stroke="#d6e1ee" />
                            <PolarAngleAxis dataKey="fullSkill" tick={{ fill: '#344666', fontSize: 12 }} />
                            <PolarRadiusAxis domain={[0, 10]} angle={90} tickCount={6} tick={false} axisLine={false} />
                            <Radar name="Điểm" dataKey="band" fill="#1756c9" stroke="#1756c9" fillOpacity={0.16} isAnimationActive={false} />
                            <Tooltip />
                        </RadarChart>
                    </ResponsiveContainer>
                ) : <p className="study-empty">Biểu đồ sẽ hiển thị khi bạn có điểm bài luyện.</p>
            ) : CLIENT_SKILLS.map(key => {
                const { color, tint, label, icon } = skillMeta[key];
                const row = skillRows.find(item => item.skill.toUpperCase() === key);
                return (
                    <Link className="study-row" key={key} to={'/app/practice?skill=' + key}>
                        <span className="study-icon" style={{ color, background: tint }}>{icon}</span>
                        <span>{label}<small>{row?.completed ?? 0} bài hoàn thành</small></span>
                        <strong>{row?.averageBand?.toFixed(1) ?? '—'}</strong>
                        <RightOutlined />
                    </Link>
                );
            })}
        </section>
    );
}
