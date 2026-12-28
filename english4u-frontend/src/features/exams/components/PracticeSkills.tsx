import { AppstoreOutlined, AudioOutlined, CustomerServiceOutlined, EditOutlined, ReadOutlined } from '@ant-design/icons';
import { Select } from 'antd';
import { EXAM_SKILL_FILTER_OPTIONS } from '../constants/exam.constants';
import { formatSkillLabel, normalizeSkillToken } from '../utils/exam.utils';

const skills = {
    READING: { background: '#e1eeff', ink: '#174dad', art: 'skill-reading', icon: ReadOutlined, style: 'bg-blue-50 text-blue-700' },
    LISTENING: { background: '#eee9ff', ink: '#5733ad', art: 'skill-listening', icon: CustomerServiceOutlined, style: 'bg-violet-50 text-violet-700' },
    WRITING: { background: '#fff0d2', ink: '#924511', art: 'skill-writing', icon: EditOutlined, style: 'bg-amber-50 text-amber-800' },
    SPEAKING: { background: '#d8f6ee', ink: '#076957', art: 'skill-speaking', icon: AudioOutlined, style: 'bg-emerald-50 text-emerald-700' },
    ALL: { background: '#edf2fa', ink: '#304765', art: 'practice-books', icon: AppstoreOutlined, style: 'bg-slate-100 text-slate-700' },
};

export function skillMeta(value: string) {
    const skill = normalizeSkillToken(value);
    return Object.prototype.hasOwnProperty.call(skills, skill) ? skills[skill as keyof typeof skills] : skills.ALL;
}

export function PracticeSkill({ value }: { value: string }) {
    const { icon: Icon, style } = skillMeta(value);
    return <span className={'inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold ' + style}>
        <Icon />{formatSkillLabel(value) || 'Tổng hợp'}
    </span>;
}

export function PracticeSkills({ value, onChange }: { value: string; onChange: (skill: string) => void }) {
    return <>
        <div className="flex-1 @xl:hidden">
            <Select size="large" aria-label="Kỹ năng" className="w-full" value={value} onChange={onChange}
                options={EXAM_SKILL_FILTER_OPTIONS.map(option => option.value === 'ALL'
                    ? { ...option, label: 'Tất cả kỹ năng' } : option)} />
        </div>
        <div role="group" aria-label="Kỹ năng" className="hidden flex-wrap gap-2 @xl:flex">
            {EXAM_SKILL_FILTER_OPTIONS.map(option => {
                const { icon: Icon } = skillMeta(option.value);
                const selected = normalizeSkillToken(value) === option.value;
                return <button key={option.value} type="button" aria-pressed={selected}
                    onClick={() => onChange(selected ? 'ALL' : option.value)}
                    className={'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ' +
                        (selected ? 'border-[#1756c9] bg-[#1756c9] text-white' : 'border-[#d6e2f2] bg-white text-[#354e72] hover:border-blue-400 hover:bg-blue-50')}>
                    <Icon aria-hidden />{option.label}
                </button>;
            })}
        </div>
    </>;
}
