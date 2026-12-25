import React, { useState } from 'react';
import { Button, Input, Radio, Segmented, Select, Tag, Typography } from 'antd';
import {
    CheckCircleFilled,
    BookOutlined,
    CoffeeOutlined,
    EditOutlined,
    FileTextOutlined,
    GlobalOutlined,
    LaptopOutlined,
    PlayCircleOutlined,
    ThunderboltOutlined,


} from '@ant-design/icons';

import type {
    DictationFormat,
    DictationGenerateRequest,
    DictationLevel,
} from '../types/dictation.types';
import { CURATED_VOICES } from '../constants/dictation.constants';
import { AccentBadge } from './AccentBadge';

const { Text } = Typography;

interface DictationSetupCardProps {
    children?: React.ReactNode;
    onStart: (request: DictationGenerateRequest, voiceId: string) => void;
    isLoading: boolean;
}

export const DictationSetupCard: React.FC<DictationSetupCardProps> = ({
    children,
    onStart,
    isLoading,
}) => {
    const [format, setFormat] = useState<DictationFormat>('sentences');
    const [topicPreset, setTopicPreset] = useState<string>('daily');
    const [customTopic, setCustomTopic] = useState<string>('');
    const [level, setLevel] = useState<DictationLevel>('medium');
    const [count, setCount] = useState<number>(5);
    const [selectedVoiceId, setSelectedVoiceId] = useState<string>('en-US-JennyNeural');

    const handleStart = () => {
        const topic = topicPreset === 'custom' && customTopic.trim() ? customTopic.trim() : topicPreset;
        onStart(
            {
                format,
                topic,
                level,
                count: format === 'paragraph' ? 1 : count,
            },
            selectedVoiceId
        );
    };

    return (
        <>
            <header className="practice-banner">
                <div>
                    <h1>Chép chính tả</h1>
                    <p>Nghe, viết lại và đối chiếu từng câu để tìm những từ bạn nghe sót.</p>
                </div>
                <div className="practice-wave" aria-hidden="true">
                    {[12,20,36,18,48,74,42,60,24,36,12,20,46,66,38,24,50,28,14].map((height,i) =>
                        <i key={i} style={{height}} />)}
                </div>
            </header>
            {children}
            <section className="practice-panel">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                    {/* 1. Format Selection */}
                    <div>
                        <Text strong style={{ fontSize: 14, color: '#334155', display: 'block', marginBottom: 10 }}>
                            Dạng bài
                        </Text>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 12 }}>
                            {[
                                {
                                    id: 'sentences' as DictationFormat,
                                    title: 'Từng câu',
                                    desc: 'Nghe từng câu ngắn (3–8s), gõ và kiểm tra lỗi ngay lập tức.',
                                    icon: <EditOutlined style={{ fontSize: 20, color: '#1756c9' }} />,
                                },
                                {
                                    id: 'paragraph' as DictationFormat,
                                    title: 'Đoạn văn',
                                    desc: 'Nghe từng câu rồi ghép lại thành một đoạn hoàn chỉnh.',
                                    icon: <FileTextOutlined style={{ fontSize: 20, color: '#0ea5e9' }} />,
                                },
                                {
                                    id: 'cloze' as DictationFormat,
                                    title: 'Điền từ khuyết',
                                    desc: 'Hiện sẵn 70% nội dung, chỉ cần nghe và điền vào các ô trống bị ẩn.',
                                    icon: <ThunderboltOutlined style={{ fontSize: 20, color: '#f59e0b' }} />,
                                },
                            ].map((item) => {
                                const active = format === item.id;
                                return (
                                    <button type="button" className="practice-format" aria-pressed={active}
                                        key={item.id} onClick={() => setFormat(item.id)}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                {item.icon}
                                                <span style={{ fontWeight: 750, color: '#0f172a', fontSize: 15 }}>{item.title}</span>
                                            </div>
                                            {active && <CheckCircleFilled style={{color: '#1756c9'}} />}
                                        </div>
                                        <Text style={{ fontSize: 13, color: '#64748b' }}>{item.desc}</Text>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. Quantity (if sentences) */}
                    {format !== 'paragraph' && (
                        <div>
                            <Text strong style={{ fontSize: 14, color: '#334155', display: 'block', marginBottom: 10 }}>
                                Số câu
                            </Text>
                            <Segmented
                                value={count}
                                onChange={(val: string | number) => setCount(Number(val))}
                                size="large"
                                options={[3, 5, 10].map(value => ({ value, label: value + ' câu' }))}
                                block
                            />
                        </div>
                    )}

                    {/* 3. Topic Selection */}
                    <div>
                        <Text strong style={{ fontSize: 14, color: '#334155', display: 'block', marginBottom: 10 }}>
                            Chủ đề
                        </Text>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                            {[
                                { key: 'daily', label: 'Đời sống hàng ngày', icon: <CoffeeOutlined /> },
                                { key: 'business', label: 'Công việc & Phỏng vấn', icon: <LaptopOutlined /> },
                                { key: 'travel', label: 'Du lịch & Khám phá', icon: <GlobalOutlined /> },
                                { key: 'academic', label: 'Học thuật & Khoa học', icon: <BookOutlined /> },
                                { key: 'custom', label: 'Chủ đề tự nhập...', icon: <EditOutlined /> },
                            ].map((t) => {
                                const isSel = topicPreset === t.key;
                                return (
                                    <Tag.CheckableTag
                                        key={t.key}
                                        checked={isSel}
                                        onChange={() => setTopicPreset(t.key)}
                                        style={{
                                            padding: '8px 16px',
                                            borderRadius: 999,
                                            fontSize: 14,
                                            fontWeight: 650,
                                            border: `1px solid ${isSel ? '#1756c9' : '#e2e8f0'}`,
                                            background: isSel ? '#1756c9' : '#fff',
                                            color: isSel ? '#fff' : '#475569',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                            {t.icon}
                                            <span>{t.label}</span>
                                        </span>
                                    </Tag.CheckableTag>
                                );
                            })}
                        </div>

                        {topicPreset === 'custom' && (
                            <Input
                                placeholder="Ví dụ: Coffee culture, Artificial Intelligence, Football, Healthy food..."
                                value={customTopic}
                                onChange={(e) => setCustomTopic(e.target.value)}
                                style={{ borderRadius: 12, padding: '10px 14px', fontSize: 14 }}
                                maxLength={60}
                            />
                        )}
                    </div>

                    {/* 4. Level & Voice */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20, alignItems: 'flex-start' }}>
                        <div>
                            <Text strong style={{ fontSize: 14, color: '#334155', display: 'block', marginBottom: 10 }}>
                                Độ khó
                            </Text>
                            <Radio.Group
                                value={level}
                                onChange={(e) => setLevel(e.target.value)}
                                size="large"
                                buttonStyle="solid"
                                style={{ width: '100%', display: 'flex', height: 40 }}
                            >
                                <Radio.Button value="easy">Dễ · A2–B1</Radio.Button>
                                <Radio.Button value="medium">Vừa · B1–B2</Radio.Button>
                                <Radio.Button value="hard">Khó · B2–C1</Radio.Button>
                            </Radio.Group>
                        </div>

                        <div>
                            <Text strong style={{ fontSize: 14, color: '#334155', display: 'block', marginBottom: 10 }}>
                                Giọng đọc AI tự nhiên
                            </Text>
                            <Select
                                value={selectedVoiceId}
                                onChange={(val) => setSelectedVoiceId(val)}
                                size="large"
                                style={{ width: '100%', height: 40 }}
                                dropdownStyle={{ borderRadius: 14 }}
                                popupMatchSelectWidth={false}
                                options={[
                                    {
                                        label: (
                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                                <AccentBadge accent="US" style={{ marginRight: 6 }} /> Giọng Mỹ (United States)
                                            </span>
                                        ),
                                        options: CURATED_VOICES.filter((v) => v.accent === 'US').map((v) => ({
                                            value: v.id,
                                            label: (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <AccentBadge accent={v.accent} />
                                                    <span style={{ fontWeight: 650 }}>{v.name}</span>
                                                    <span style={{ color: '#64748b', fontSize: 13 }}>
                                                        ({v.gender === 'female' ? 'Nữ' : 'Nam'}) – {v.description.split('–')[1]?.trim() ?? ''}
                                                    </span>
                                                </div>
                                            ),
                                        })),
                                    },
                                    {
                                        label: (
                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                                <AccentBadge accent="UK" style={{ marginRight: 6 }} /> Giọng Anh (United Kingdom)
                                            </span>
                                        ),
                                        options: CURATED_VOICES.filter((v) => v.accent === 'UK').map((v) => ({
                                            value: v.id,
                                            label: (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <AccentBadge accent={v.accent} />
                                                    <span style={{ fontWeight: 650 }}>{v.name}</span>
                                                    <span style={{ color: '#64748b', fontSize: 13 }}>
                                                        ({v.gender === 'female' ? 'Nữ' : 'Nam'}) – {v.description.split('–')[1]?.trim() ?? ''}
                                                    </span>
                                                </div>
                                            ),
                                        })),
                                    },
                                    {
                                        label: (
                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                                <AccentBadge accent="AU" style={{ marginRight: 6 }} /> Giọng Úc (Australia)
                                            </span>
                                        ),
                                        options: CURATED_VOICES.filter((v) => v.accent === 'AU').map((v) => ({
                                            value: v.id,
                                            label: (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <AccentBadge accent={v.accent} />
                                                    <span style={{ fontWeight: 650 }}>{v.name}</span>
                                                    <span style={{ color: '#64748b', fontSize: 13 }}>
                                                        ({v.gender === 'female' ? 'Nữ' : 'Nam'}) – {v.description.split('–')[1]?.trim() ?? ''}
                                                    </span>
                                                </div>
                                            ),
                                        })),
                                    },
                                    {
                                        label: (
                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                                <AccentBadge accent="CA" style={{ marginRight: 6 }} /> Giọng Canada
                                            </span>
                                        ),
                                        options: CURATED_VOICES.filter((v) => v.accent === 'CA').map((v) => ({
                                            value: v.id,
                                            label: (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <AccentBadge accent={v.accent} />
                                                    <span style={{ fontWeight: 650 }}>{v.name}</span>
                                                    <span style={{ color: '#64748b', fontSize: 13 }}>
                                                        ({v.gender === 'female' ? 'Nữ' : 'Nam'}) – {v.description.split('–')[1]?.trim() ?? ''}
                                                    </span>
                                                </div>
                                            ),
                                        })),
                                    },
                                    {
                                        label: (
                                            <span style={{ fontWeight: 700, color: '#1e293b' }}>
                                                <AccentBadge accent="IE" style={{ marginRight: 6 }} /> Giọng Ireland & <AccentBadge accent="IN" style={{ marginRight: 6 }} /> Ấn Độ
                                            </span>
                                        ),
                                        options: CURATED_VOICES.filter((v) => v.accent === 'IE' || v.accent === 'IN').map((v) => ({
                                            value: v.id,
                                            label: (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                    <AccentBadge accent={v.accent} />
                                                    <span style={{ fontWeight: 650 }}>{v.name}</span>
                                                    <span style={{ color: '#64748b', fontSize: 13 }}>
                                                        ({v.gender === 'female' ? 'Nữ' : 'Nam'}) – {v.description.split('–')[1]?.trim() ?? ''}
                                                    </span>
                                                </div>
                                            ),
                                        })),
                                    },
                                ]}
                            />
                        </div>
                    </div>

                    {/* Start Button */}
                    <Button
                        type="primary"
                        size="large"
                        icon={<PlayCircleOutlined />}
                        loading={isLoading}
                        onClick={handleStart}
                        style={{ alignSelf: 'flex-end', height: 46, borderRadius: 10, fontWeight: 650 }}
                    >
                        {isLoading ? 'AI đang tạo bài luyện tập...' : 'Bắt đầu luyện tập'}
                    </Button>
                </div>
            </section>
        </>
    );
};
