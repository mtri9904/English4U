import { useEffect, useRef, useState } from 'react';
import { AppstoreFilled, CheckCircleFilled, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import './TopicStrip.css';

type Props = {
    topics: { name: string; count: number; image?: string }[];
    value: string;
    onChange: (name: string) => void;
};

export function TopicStrip({ topics, value, onChange }: Props) {
    const strip = useRef<HTMLDivElement>(null);
    const [start, setStart] = useState(true);
    const [end, setEnd] = useState(false);
    const selected = topics.findIndex(t => t.name === value);

    useEffect(() => {
        const row = strip.current!;
        const measure = () => {
            setStart(row.scrollLeft <= 1);
            setEnd(row.scrollWidth - row.clientWidth - row.scrollLeft <= 1);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(row);
        row.addEventListener('scroll', measure);
        measure();
        return () => {
            observer.disconnect();
            row.removeEventListener('scroll', measure);
        };
    }, [topics]);

    useEffect(() => {
        const row = strip.current!;
        const card = row.children[selected] as HTMLElement | undefined;
        if (!card) return;
        const left = card.offsetLeft - row.scrollLeft;
        const right = left + card.offsetWidth - row.clientWidth;
        if (left < 0 || right > 0) row.scrollBy({ left: left < 0 ? left : right });
    }, [selected]);

    function scroll(direction: number) {
        const row = strip.current!;
        row.scrollBy({ left: direction * Math.max(160, row.clientWidth * 0.8) });
    }

    return <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
            <h3 className="text-base font-bold">Khám phá chủ đề</h3>
            <div className="flex gap-2">
                <Button shape="circle" icon={<LeftOutlined />} aria-label="Cuộn sang trái" disabled={start} onClick={() => scroll(-1)} />
                <Button shape="circle" icon={<RightOutlined />} aria-label="Cuộn sang phải" disabled={end} onClick={() => scroll(1)} />
            </div>
        </div>
        <div className="library-topics" role="group" aria-label="Lọc theo chủ đề" ref={strip}>
            {topics.map(({ name, count, image }, index) =>
                <button type="button" key={name} aria-pressed={value === name}
                    tabIndex={selected === index ? 0 : -1}
                    onClick={() => onChange(name)}
                    onKeyDown={event => {
                        const target = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: topics.length - 1 }[event.key];
                        if (target === undefined) return;
                        event.preventDefault();
                        const next = strip.current?.children[target] as HTMLButtonElement | undefined;
                        next?.focus();
                    }}>
                    {image ? <img key={image} src={image} alt="" loading="lazy" draggable={false}
                        onError={e => { e.currentTarget.hidden = true; }} /> : <AppstoreFilled className="topic-grid-icon" />}
                    <strong>{name || 'Tất cả'}</strong>
                    <span className="text-xs">{count.toLocaleString('vi-VN')} thẻ</span>
                    {value === name && <CheckCircleFilled className="topic-check" />}
                </button>)}
        </div>
    </div>;
}
