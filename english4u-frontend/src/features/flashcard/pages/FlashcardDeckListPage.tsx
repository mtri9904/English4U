import { WordDrop } from '../components/WordDrop';
import { DeckUpdates } from '../components/DeckUpdates';
import { WordLibrary } from '../components/WordLibrary';
import { Tabs } from 'antd';
import { AppDrawer } from '@/components/AppDrawer';
import React, { useState } from 'react';
import {
    Card,
    ColorPicker,
    Flex,
    Button,
    Input,
    Form,
    Tag,
    Space,
    Typography,
    Segmented,
    message,
    Popconfirm,
    Empty,
    Spin,
    Select,
} from 'antd';
import {
    PlusOutlined,
    CheckOutlined,
    BookOutlined,
    BgColorsOutlined,
    FireOutlined,
    DeleteOutlined,
    PlayCircleOutlined,
    BulbOutlined,
    SoundOutlined,
    RightCircleOutlined,
    AimOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { useQueryClient } from '@tanstack/react-query';
import {
    useFlashcardDecksQuery,
    flashcardKeys,
} from '../hooks/useFlashcardQueries';
import { flashcardService as flashcardApi } from '../services/flashcard.service';
import type { CreateDeckRequest, AiEnrichWordResponse } from '../types/flashcard.types';

const { Text, Paragraph } = Typography;

import { DECK_COLORS } from '../constants/flashcard.constants';
function bookInk(hex: string) {
    const rgb = parseInt(hex.slice(1), 16);
    const [r, g, b] = [16, 8, 0].map(shift => {
        const channel = ((rgb >> shift) & 255) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#101f3d' : '#fff';
}

function DeckBook({ color }: { color: string }) {
    return <span className="practice-book" style={{ backgroundColor: color, color: bookInk(color), flexShrink: 0, border: '1px solid #101f3d1a' }}>
        <BookOutlined />
    </span>;
}

function DeckColorField({ value = DECK_COLORS[0].value, onChange }: { value?: string; onChange?: (color: string) => void }) {
    return (
        <Flex vertical gap={16}>
            <Flex gap={12} wrap="wrap">
                {DECK_COLORS.map(({ label, value: color }) => {
                    const selected = value.toLowerCase() === color;
                    return <Button key={color} shape="circle" aria-label={label} title={label} aria-pressed={selected}
                        onClick={() => onChange?.(color)}
                        style={{ background: color, color: bookInk(color), border: 0, boxShadow: selected ? '0 0 0 3px white, 0 0 0 5px ' + color : undefined }}>
                        {selected && <CheckOutlined />}
                    </Button>;
                })}
            </Flex>
            <ColorPicker value={value} disabledAlpha placement="topLeft" format="hex" disabledFormat trigger="click"
                onChange={color => onChange?.(color.toHexString())}>
                <Button size="large" icon={<BgColorsOutlined />} style={{ alignSelf: 'flex-start' }}>
                    Màu tùy chỉnh
                    <span style={{ width: 16, height: 16, borderRadius: 4, background: value, border: '1px solid #101f3d22' }} />
                    <code>{value.toUpperCase()}</code>
                </Button>
            </ColorPicker>
        </Flex>
    );
}

export const FlashcardDeckListPage: React.FC = () => {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data: decks = [], isLoading, isError, refetch } = useFlashcardDecksQuery();

    const [isCreateDeckOpen, setIsCreateDeckOpen] = useState(false);
    const [isAiQuickAddOpen, setIsAiQuickAddOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const [createDeckForm] = Form.useForm();
    const [aiQuickAddForm] = Form.useForm();

    // AI Enrichment state
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [enrichedResult, setEnrichedResult] = useState<AiEnrichWordResponse | null>(null);

    const totalCards = decks.reduce((sum, d) => sum + d.totalCards, 0);
    const totalDue = decks.reduce((sum, d) => sum + d.dueCards, 0);

    const playAudio = (text: string, audioUrl?: string) => {
        if (audioUrl) {
            try {
                const audio = new Audio(audioUrl);
                audio.play().catch(() => playSpeech(text));
                return;
            } catch {
                // fallback
            }
        }
        playSpeech(text);
    };

    const playSpeech = (text: string) => {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'en-US';
            utterance.rate = 0.9;
            window.speechSynthesis.speak(utterance);
        }
    };

    const handleCreateDeck = async (values: CreateDeckRequest) => {
        try {
            setCreating(true);
            await flashcardApi.createDeck(values);
            message.success('Tạo bộ thẻ mới thành công!');
            setIsCreateDeckOpen(false);
            createDeckForm.resetFields();
            queryClient.invalidateQueries({ queryKey: flashcardKeys.allDecks });
        } catch {
            message.error('Không thể tạo bộ thẻ. Vui lòng thử lại.');
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteDeck = async (deckId: string) => {
        try {
            await flashcardApi.deleteDeck(deckId);
            message.success('Đã xóa bộ thẻ.');
            queryClient.invalidateQueries({ queryKey: flashcardKeys.allDecks });
        } catch {
            message.error('Không thể xóa bộ thẻ.');
        }
    };

    const handleAiAnalyze = async () => {
        const word = aiQuickAddForm.getFieldValue('word');
        if (!word?.trim()) {
            message.warning('Vui lòng nhập từ vựng trước khi phân tích!');
            return;
        }

        try {
            setIsAiLoading(true);
            const res = await flashcardApi.enrichWord(word.trim());
            setEnrichedResult(res);
            message.success('Đã tìm phiên âm, nghĩa tiếng Việt và ảnh thành công!');
        } catch {
            message.error('Không thể tra cứu thông tin từ vựng. Vui lòng thử lại.');
        } finally {
            setIsAiLoading(false);
        }
    };

    const handleSaveAiWord = async () => {
        if (!enrichedResult) return;
        const deckId = aiQuickAddForm.getFieldValue('deckId');
        if (!deckId) {
            message.warning('Vui lòng chọn bộ thẻ muốn lưu vào!');
            return;
        }

        try {
            await flashcardApi.createCard({
                deckId,
                word: enrichedResult.word,
                meaningVi: enrichedResult.meaningVi,
                phonetic: enrichedResult.phonetic,
                partOfSpeech: enrichedResult.partOfSpeech,
                definitionEn: enrichedResult.definitionEn,
                exampleSentence: enrichedResult.exampleSentence,
                exampleSentenceVi: enrichedResult.exampleSentenceVi,
                collocations: enrichedResult.collocations,
                imageUrl: enrichedResult.imageUrl,
                audioUrl: enrichedResult.audioUrl,
                quizDistractors: enrichedResult.quizDistractors,
            });

            message.success(`Đã thêm từ "${enrichedResult.word}" vào bộ thẻ!`);
            setIsAiQuickAddOpen(false);
            setEnrichedResult(null);
            aiQuickAddForm.resetFields();
            queryClient.invalidateQueries({ queryKey: flashcardKeys.allDecks });
        } catch {
            message.error('Không thể lưu từ vào bộ thẻ.');
        }
    };

    const [dueOnly, setDueOnly] = useState(false);
    const [tab, setTab] = useState('mine');
    const visibleDecks = dueOnly ? decks.filter(deck => deck.dueCards > 0) : decks;

    return (
        <div className="practice-page">
            <header className="practice-banner">
                <div>
                    <h1>Flashcard từ vựng</h1>
                    {!isLoading && !isError && <p>{decks.length} bộ thẻ · {totalCards} thẻ
                        <span className="practice-due"><FireOutlined /> {totalDue} cần ôn</span>
                    </p>}
                </div>
                <Space wrap size={10}>
                    <Button size="large" icon={<BulbOutlined />} onClick={() => setIsAiQuickAddOpen(true)}>
                        Thêm từ bằng AI
                    </Button>
                    <Button size="large" type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateDeckOpen(true)}>
                        Tạo bộ thẻ
                    </Button>
                </Space>
            </header>
            <div id="library-start" className="scroll-mt-20">
                <Tabs activeKey={tab} onChange={setTab} items={[
                    { key: 'mine', label: 'Bộ thẻ của tôi' },
                    { key: 'library', label: 'Thư viện English4U' },
                ]} />
            </div>
            {tab === 'library' ? <WordLibrary /> : <>
            <div className="practice-tools">
                <h2>Danh sách bộ thẻ</h2>
                <Segmented aria-label="Lọc bộ thẻ" value={dueOnly ? 'Cần ôn' : 'Tất cả'}
                    options={['Tất cả', 'Cần ôn']} onChange={value => setDueOnly(value === 'Cần ôn')} />
            </div>

            {isLoading ? (
                <PageLoadingState type="spin" tip="Đang nạp các bộ thẻ từ vựng..." />
            ) : isError ? (
                <PageErrorState
                    title="Không thể tải danh sách bộ thẻ"
                    onRetry={() => refetch()}
                />
            ) : decks.length === 0 ? (
                <Card style={{ borderRadius: 16, textAlign: 'center', padding: '40px 20px' }}>
                    <Empty
                        image={APP_EMPTY_IMAGE}
                        imageStyle={{ height: 96 }}
                        description="Bạn chưa có bộ thẻ từ vựng nào. Hãy tạo ngay một bộ thẻ hoặc dùng AI để thêm từ nhé!"
                    >
                        <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsCreateDeckOpen(true)}>
                            Tạo bộ thẻ đầu tiên
                        </Button>
                    </Empty>
                </Card>
            ) : !visibleDecks.length ? (
                <section className="practice-panel">
                    <Empty image={APP_EMPTY_IMAGE} description="Bạn không còn thẻ nào đến hạn ôn.">
                        <Button onClick={() => setDueOnly(false)}>Xem tất cả bộ thẻ</Button>
                    </Empty>
                </section>
            ) : (
                <div className="practice-decks">
                    {visibleDecks.map(deck => (
                        <article key={deck.id} className="practice-panel">
                            <div className="practice-tools">
                                <DeckBook color={deck.color} />
                                {deck.dueCards > 0 && <Tag color="orange">{deck.dueCards} cần ôn</Tag>}
                                <Popconfirm title="Xóa bộ thẻ?" description="Toàn bộ thẻ trong bộ này sẽ bị xóa."
                                    onConfirm={() => handleDeleteDeck(deck.id)} okText="Xóa" cancelText="Hủy" okButtonProps={{danger:true}}>
                                    <Button type="text" aria-label={'Xóa bộ thẻ ' + deck.title} icon={<DeleteOutlined />} />
                                </Popconfirm>
                            </div>
                            <h3>{deck.title}</h3>
                            {deck.icon?.startsWith('library:') && <DeckUpdates deckId={deck.id} />}
                            <Paragraph ellipsis={{rows: 2}}>{deck.description || 'Chưa có mô tả'}</Paragraph>
                            <div className="practice-tools">
                                <span>{deck.totalCards} thẻ</span>
                                <Button onClick={() => navigate('/app/flashcards/' + deck.id)}>Chi tiết</Button>
                                <WordDrop deck={deck} />
                                <Button type="primary" icon={<PlayCircleOutlined />} disabled={!deck.totalCards}
                                    onClick={() => navigate('/app/flashcards/' + deck.id + '/study')}>Học ngay</Button>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            </>}
            <AppDrawer
                title={<Flex align="center" gap={12}>
                    <BookOutlined style={{ padding: 10, background: '#dcecff', color: '#1756c9', borderRadius: 12 }} />
                    <span style={{ fontSize: 21 }}>Tạo bộ thẻ</span>
                </Flex>}
                styles={{ header: { background: '#f3f8ff' } }}
                open={isCreateDeckOpen}
                onClose={() => setIsCreateDeckOpen(false)}
                destroyOnHidden
                footer={<>
                    <Button size="large" onClick={() => setIsCreateDeckOpen(false)}>Hủy</Button>
                    <Button size="large" type="primary" icon={<PlusOutlined />} loading={creating} htmlType="submit" form="flashcard-create-deck">Tạo bộ thẻ</Button>
                </>}
            >
                <Form
                    id="flashcard-create-deck"
                    form={createDeckForm}
                    layout="vertical"
                    onFinish={handleCreateDeck}
                    initialValues={{ color: '#2563eb', isPublic: false }}
                >
                    <Form.Item noStyle shouldUpdate>
                        {({ getFieldValue }) => {
                            const color = getFieldValue('color') || DECK_COLORS[0].value;
                            return (
                                <section style={{ borderRadius: 16, padding: 20, marginBottom: 24,
                                    background: 'linear-gradient(110deg, ' + color + '20, ' + color + '05)', border: '1px solid #dfe7f2' }}>
                                    <Text type="secondary">Xem trước bộ thẻ</Text>
                                    <Flex align="center" gap={18} style={{ marginTop: 12 }}>
                                        <DeckBook color={color} />
                                        <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                                            <h3 style={{ fontSize: 20, color: '#101f3d', fontWeight: 750, margin: 0 }}>
                                                {getFieldValue('title')?.trim() || 'Tên bộ thẻ'}
                                            </h3>
                                            <Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ margin: 0 }}>
                                                {getFieldValue('description')?.trim() || '0 thẻ'}
                                            </Paragraph>
                                        </div>
                                    </Flex>
                                </section>
                            );
                        }}
                    </Form.Item>
                    <Form.Item name="title" label="Tên bộ thẻ"
                        rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên bộ thẻ.' }]}>
                        <Input size="large" placeholder="Ví dụ: Từ vựng IELTS chủ đề môi trường" />
                    </Form.Item>
                    <Form.Item name="description" label="Mô tả (không bắt buộc)">
                        <Input.TextArea rows={3} placeholder="Bạn muốn ghi nhớ những gì trong bộ thẻ này?" />
                    </Form.Item>
                    <Form.Item name="color" label="Màu sắc chủ đạo">
                        <DeckColorField />
                    </Form.Item>
                </Form>
            </AppDrawer>

            <AppDrawer
                title={<Space><BulbOutlined />Thêm từ bằng AI</Space>}
                open={isAiQuickAddOpen}
                onClose={() => {
                    setIsAiQuickAddOpen(false);
                    setEnrichedResult(null);
                }}
                footer={enrichedResult && !isAiLoading ? (
                    <Button type="primary" icon={<PlusOutlined />} onClick={handleSaveAiWord}>
                        Lưu vào bộ thẻ
                    </Button>
                ) : null}
                width={650}
                destroyOnHidden
            >
                <Form form={aiQuickAddForm} layout="vertical">
                    <Form.Item
                        name="word"
                        label="Nhập từ vựng hoặc cụm từ tiếng Anh"
                        rules={[{ required: true, message: 'Vui lòng nhập từ vựng!' }]}
                    >
                        <Input
                            size="large"
                            placeholder="Ví dụ: ubiquitous, ameliorate, spill the beans..."
                            suffix={
                                <Button
                                    type="primary"
                                    icon={<BulbOutlined />}
                                    loading={isAiLoading}
                                    onClick={handleAiAnalyze}
                                    style={{ borderRadius: 8 }}
                                >
                                    AI Phân tích
                                </Button>
                            }
                            onPressEnter={handleAiAnalyze}
                        />
                    </Form.Item>

                    <Form.Item
                        name="deckId"
                        label="Lưu vào bộ thẻ"
                        rules={[{ required: true, message: 'Vui lòng chọn bộ thẻ!' }]}
                        initialValue={decks[0]?.id}
                    >
                        <Select
                            placeholder="Chọn bộ thẻ..."
                            options={decks.map((d) => ({ label: `${d.title} (${d.totalCards} từ)`, value: d.id }))}
                        />
                    </Form.Item>

                    {/* AI Preview Result */}
                    {isAiLoading && (
                        <div style={{ textAlign: 'center', padding: '30px 0' }}>
                            <Spin size="large" />
                            <div style={{ marginTop: 12, color: '#2563eb', fontWeight: 600 }}>
                                AI đang tra cứu phiên âm, dịch nghĩa và vẽ ảnh minh họa 3D...
                            </div>
                        </div>
                    )}

                    {enrichedResult && !isAiLoading && (
                        <Card
                            style={{
                                marginTop: 16,
                                borderRadius: 16,
                                background: '#f8fafc',
                                border: '1px solid #cbd5e1',
                                overflow: 'hidden'
                            }}
                        >
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
                                {/* 3D Image preview */}
                                {enrichedResult.imageUrl && (
                                    <img
                                        src={enrichedResult.imageUrl}
                                        alt={enrichedResult.word}
                                        style={{
                                            width: 140,
                                            height: 105,
                                            borderRadius: 12,
                                            objectFit: 'cover',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                                        }}
                                    />
                                )}
                                <div style={{ flex: '1 1 220px', minWidth: 0, overflowWrap: 'anywhere' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                                        <Text strong style={{ fontSize: '1.25rem', color: '#0f172a' }}>
                                            {enrichedResult.word}
                                        </Text>
                                        <Tag color="blue">{enrichedResult.partOfSpeech}</Tag>
                                        <Button
                                            type="text"
                                            size="small"
                                            icon={<SoundOutlined />}
                                            onClick={() => playAudio(enrichedResult.word, enrichedResult.audioUrl)}
                                        />
                                    </div>
                                    <div style={{ color: '#64748b', fontStyle: 'italic', marginBottom: 6 }}>
                                        {enrichedResult.phonetic}
                                    </div>
                                    <div style={{ margin: '6px 0 10px' }}>
                                        <Text strong style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.85rem', marginBottom: 2 }}>
                                            <RightCircleOutlined />
                                            <span>Nghĩa tiếng Việt:</span>
                                        </Text>
                                        <Input
                                            value={enrichedResult.meaningVi}
                                            onChange={(e) => setEnrichedResult({ ...enrichedResult, meaningVi: e.target.value })}
                                            placeholder="Nghĩa tiếng Việt..."
                                            style={{ borderRadius: 8, fontWeight: 600, color: '#15803d' }}
                                        />
                                    </div>
                                    <div style={{ fontSize: '0.85rem', color: '#475569', marginBottom: 4 }}>
                                        <strong>Ví dụ:</strong> {enrichedResult.exampleSentence}
                                    </div>
                                    {enrichedResult.collocations && (
                                        <div style={{ fontSize: '0.8rem', color: '#9333ea', marginBottom: 4 }}>
                                            <strong>Collocations:</strong> {enrichedResult.collocations}
                                        </div>
                                    )}
                                    {enrichedResult.quizDistractors && (
                                        <div style={{ fontSize: '0.8rem', color: '#d97706', marginTop: 4 }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                                                <AimOutlined />
                                                <strong>Đáp án trắc nghiệm nhiễu (Quiz):</strong>
                                            </div>
                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                                                {enrichedResult.quizDistractors.split('|').map((d, idx) => (
                                                    <Tag key={idx} color="orange" style={{ borderRadius: 6, fontSize: '0.75rem' }}>
                                                        {d.trim()}
                                                    </Tag>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>
                    )}
                </Form>
            </AppDrawer>
        </div>
    );
};
