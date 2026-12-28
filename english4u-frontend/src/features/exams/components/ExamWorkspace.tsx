import type { ReactNode } from 'react';
import { Button } from 'antd';
import { ArrowLeftOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { CreateSectionDto } from '../types/exam.types';

export function ExamToolbar({ title, subtitle, busy, children }: {
    title: string;
    subtitle: string;
    busy?: boolean;
    children: ReactNode;
}) {
    const navigate = useNavigate();
    return (
        <header className="sticky top-[66px] z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#12376f] bg-[url('/images/admin-exam-sky.svg')] bg-cover bg-left p-4 text-white @[720px]:px-6 @[720px]:py-5">
            <div className="flex min-w-0 items-center gap-3">
                <Button ghost size="large" icon={<ArrowLeftOutlined />} disabled={busy}
                    aria-label="Quay về danh sách đề thi" onClick={() => navigate('/admin/exams')} />
                <div className="min-w-0">
                    <h1 className="text-xl font-bold tracking-tight @[720px]:text-2xl">{title}</h1>
                    <p className="mt-1 text-sm text-blue-50">{subtitle}</p>
                </div>
            </div>
            <div className="flex w-full flex-wrap gap-2 [&>button:last-child]:flex-1 @[720px]:w-auto">{children}</div>
        </header>
    );
}

type SectionParts = { [K in keyof Pick<CreateSectionDto, 'readingPassages' | 'listeningParts' | 'writingTasks' | 'speakingParts'>]?: readonly unknown[] | null };

export function ExamContents({ skill, section, children }: {
    skill: string;
    section: SectionParts;
    children?: ReactNode;
}) {
    const name = skill.toLowerCase();
    const count = (name === 'reading' ? section.readingPassages : name === 'writing' ? section.writingTasks
        : name === 'speaking' ? section.speakingParts : section.listeningParts)?.length ?? 0;
    const label = name === 'reading' ? 'Passage' : name === 'writing' ? 'Task' : 'Part';
    return (
        <nav aria-label="Các phần trong đề" className="flex flex-wrap items-center gap-3">
            <h2 className="mr-auto flex items-center gap-2 text-lg font-bold">
                <UnorderedListOutlined className="text-blue-700!" /> Nội dung đề
            </h2>
            {children}
            {count > 1 && <div className="flex flex-wrap gap-2">
                {Array.from({ length: count }, (_, index) => (
                    <Button key={index} onClick={() => {
                        const part = document.getElementById(`exam-part-${index}`);
                        part?.focus({ preventScroll: true });
                        part?.scrollIntoView({ block: 'start' });
                    }}>{label} {index + 1}</Button>
                ))}
            </div>}
        </nav>
    );
}
