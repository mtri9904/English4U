import { Collapse } from 'antd';
import { Link } from 'react-router-dom';
import { ArrowRightOutlined } from '@ant-design/icons';
import type React from 'react';

export interface SkillAnalyticItem {
    key: string;
    label: string;
    color: string;
    tint: string;
    icon: React.ReactNode;
    attempts: number;
    avgScore: number | null;
    bestScore: number | null;
    extraMetric: string | null;
    advice: string;
}

interface ProgressSkillBreakdownProps {
    skillAnalytics: SkillAnalyticItem[];
}

export function ProgressSkillBreakdown({ skillAnalytics }: ProgressSkillBreakdownProps) {
    return (
        <section className="ach-panel">
            <div className="ach-head"><div><h2>Điểm từng kỹ năng</h2><p>Chọn kỹ năng để xem nhận xét</p></div></div>
            <Collapse ghost accordion expandIconPosition="end" items={skillAnalytics.map(skill => ({
                key: skill.key,
                label: <div className="ach-skill">
                    <span style={{ color: skill.color, background: skill.tint }}>{skill.icon}</span>
                    <div>{skill.label}<small>{skill.attempts} lượt luyện</small></div>
                    <strong>{skill.avgScore?.toFixed(1) ?? '—'}</strong>
                </div>,
                children: <div className="ach-advice">
                    <b>Cao nhất {skill.bestScore?.toFixed(1) ?? '—'}</b>
                    {skill.extraMetric && <p>{skill.extraMetric}</p>}
                    <p>{skill.advice}</p>
                    <Link to={'/app/practice?skill=' + skill.key}>Luyện {skill.label} <ArrowRightOutlined /></Link>
                </div>,
            }))} />
        </section>
    );
}
