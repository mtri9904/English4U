import React, { useState, useEffect } from 'react';
import {
    Form,
    Flex,
    Row,
    Col,
    Input,
    Button,
    App,
} from 'antd';
import { AppDrawer } from '@/components/AppDrawer';
import { BulbOutlined, BookOutlined, CheckOutlined } from '@ant-design/icons';
import { flashcardService } from '../services/flashcard.service';
import { FlashcardImageCycler } from './FlashcardImageCycler';
import type {
    FlashcardItemDto,
    CreateFlashcardItemRequest,
    UpdateFlashcardItemRequest,
} from '../types/flashcard.types';

interface FlashcardAddEditDrawerProps {
    isOpen: boolean;
    deckId: string;
    editingCard: FlashcardItemDto | null;
    onClose: () => void;
    onSuccess: () => void;
}

export const FlashcardAddEditDrawer: React.FC<FlashcardAddEditDrawerProps> = ({
    isOpen,
    deckId,
    editingCard,
    onClose,
    onSuccess,
}) => {
    const { message } = App.useApp();
    const [form] = Form.useForm();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [isChangingImage, setIsChangingImage] = useState(false);
    const [candidateImages, setCandidateImages] = useState<string[]>([]);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [selectedImageUrl, setSelectedImageUrl] = useState<string>('');
    const [enrichedWord, setEnrichedWord] = useState<string>('');

    const currentImageUrl = Form.useWatch('imageUrl', form);

    useEffect(() => {
        if (isOpen) {
            if (editingCard) {
                form.setFieldsValue(editingCard);
                setSelectedImageUrl(editingCard.imageUrl || '');
                setCandidateImages(editingCard.imageUrl ? [editingCard.imageUrl] : []);
                setCurrentImageIndex(0);
                setEnrichedWord(editingCard.word.trim().toLowerCase());
            } else {
                form.resetFields();
                setSelectedImageUrl('');
                setCandidateImages([]);
                setCurrentImageIndex(0);
                setEnrichedWord('');
            }
        }
    }, [isOpen, editingCard, form]);

    const handleAiAutoFill = async () => {
        const word = form.getFieldValue('word');
        if (!word?.trim()) {
            message.warning('Vui lòng nhập từ vựng trước!');
            return;
        }

        try {
            setIsAiLoading(true);
            setSelectedImageUrl('');
            setCandidateImages([]);
            setCurrentImageIndex(0);

            const res = await flashcardService.enrichWord(word.trim());
            setEnrichedWord(word.trim().toLowerCase());

            form.setFieldsValue({
                phonetic: res.phonetic,
                partOfSpeech: res.partOfSpeech,
                meaningVi: res.meaningVi,
                definitionEn: res.definitionEn,
                exampleSentence: res.exampleSentence,
                exampleSentenceVi: res.exampleSentenceVi,
                collocations: res.collocations,
                imageUrl: res.imageUrl,
                audioUrl: res.audioUrl,
                quizDistractors: res.quizDistractors,
            });
            setSelectedImageUrl(res.imageUrl || '');

            const candidates = Array.from(
                new Set([res.imageUrl, ...(res.candidateImages || [])].filter(Boolean) as string[])
            );
            if (candidates.length > 0) {
                setCandidateImages(candidates);
                const idx = candidates.indexOf(res.imageUrl);
                setCurrentImageIndex(idx >= 0 ? idx : 0);
                if (candidates.length > 1) {
                    const nextUrl = candidates[(idx >= 0 ? idx + 1 : 1) % candidates.length];
                    const preload = new window.Image();
                    preload.src = nextUrl;
                }
            } else {
                setCandidateImages(res.imageUrl ? [res.imageUrl] : []);
                setCurrentImageIndex(0);
            }

            const modelNotice = res.modelUsed ? ` (${res.modelUsed})` : '';
            message.success(`Đã tự động điền đầy đủ từ vựng & câu hỏi trắc nghiệm bằng AI${modelNotice}!`);
        } catch {
            message.error('Không thể gọi dịch vụ tự động. Vui lòng thử lại hoặc tự nhập thông tin.');
        } finally {
            setIsAiLoading(false);
        }
    };

    const handleCycleNextImage = async () => {
        const word = form.getFieldValue('word');
        if (!word?.trim()) {
            message.warning('Vui lòng nhập từ vựng trước!');
            return;
        }

        try {
            setIsChangingImage(true);
            const currentWord = word.trim().toLowerCase();
            let list = candidateImages;

            if (list.length <= 1 || (enrichedWord && currentWord !== enrichedWord)) {
                const res = await flashcardService.enrichWord(word.trim());
                setEnrichedWord(currentWord);
                const fetched = res.candidateImages?.filter(Boolean) || [];
                const freshList = Array.from(
                    new Set([res.imageUrl, ...fetched].filter(Boolean) as string[])
                );
                if (freshList.length > 0) {
                    list = freshList;
                    setCandidateImages(freshList);
                }
            }

            if (list.length > 1) {
                const current = selectedImageUrl || form.getFieldValue('imageUrl') || '';
                let currentIdx = list.indexOf(current);
                if (currentIdx === -1) {
                    currentIdx = currentImageIndex;
                }
                const nextIdx = (currentIdx + 1) % list.length;
                const nextUrl = list[nextIdx];

                setCurrentImageIndex(nextIdx);
                setSelectedImageUrl(nextUrl);
                form.setFieldValue('imageUrl', nextUrl);

                const subsequentIdx = (nextIdx + 1) % list.length;
                if (subsequentIdx !== nextIdx) {
                    const preload = new window.Image();
                    preload.src = list[subsequentIdx];
                }

                message.success(`Đã đổi sang hình ${nextIdx + 1}/${list.length}!`);
            } else if (list.length === 1) {
                message.info('Chỉ có 1 hình ảnh từ Pixabay cho từ vựng này.');
            } else {
                message.warning('Không tìm thấy thêm ảnh Pixabay cho từ vựng này.');
            }
        } catch {
            message.error('Không thể đổi hình lúc này.');
        } finally {
            setIsChangingImage(false);
        }
    };

    const handleFormSubmit = async (values: any) => {
        try {
            setIsSubmitting(true);
            if (editingCard) {
                await flashcardService.updateCard(editingCard.id, values as UpdateFlashcardItemRequest);
                message.success('Đã cập nhật thẻ từ vựng!');
            } else {
                await flashcardService.createCard({
                    deckId,
                    ...values,
                } as CreateFlashcardItemRequest);
                message.success('Đã thêm thẻ mới vào bộ thẻ!');
            }

            form.resetFields();
            onSuccess();
        } catch {
            message.error('Có lỗi xảy ra khi lưu thẻ.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const heading = { fontSize: 18, fontWeight: 700, color: '#101f3d', margin: '0 0 14px' };
    const field = { marginBottom: 16 };

    return (
        <AppDrawer
            title={<Flex gap={12} align="center">
                <BookOutlined style={{ padding: 10, background: '#dcecff', color: '#1756c9', borderRadius: 12 }} />
                <span style={{ fontSize: 21 }}>{editingCard ? 'Chỉnh sửa từ vựng' : 'Thêm từ mới'}</span>
            </Flex>}
            open={isOpen}
            onClose={onClose}
            styles={{ header: { background: '#f3f8ff' } }}
            footer={<>
                <Button size="large" onClick={onClose}>Hủy</Button>
                <Button type="primary" size="large" icon={<CheckOutlined />} form="flashcard-editor"
                    htmlType="submit" loading={isSubmitting} disabled={isAiLoading || isChangingImage}>
                    {editingCard ? 'Lưu thay đổi' : 'Thêm vào bộ thẻ'}
                </Button>
            </>}
            width={860}
            destroyOnHidden
        >
            <Form id="flashcard-editor" scrollToFirstError form={form} layout="vertical" onFinish={handleFormSubmit}>
                <section style={{ background: '#eaf3ff', padding: 18, borderRadius: 16, marginBottom: 24 }}>
                    <Row gutter={[12, 12]}>
                        <Col xs={24} sm={16}>
                            <Form.Item name="word" label="Từ hoặc cụm từ tiếng Anh" style={{ margin: 0 }}
                                rules={[{ required: true, whitespace: true, message: 'Nhập từ hoặc cụm từ bạn muốn học.' }]}>
                                <Input size="large" placeholder="Ví dụ: resilient" />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={8} style={{ alignSelf: 'flex-end' }}>
                            <Button block type="primary" size="large" icon={<BulbOutlined />}
                                loading={isAiLoading} onClick={handleAiAutoFill}>Tự điền bằng AI</Button>
                        </Col>
                    </Row>
                    <div style={{ marginTop: 10, color: '#425d80', fontSize: 13 }}>
                        AI có thể điền lại nghĩa, phiên âm, ví dụ và ảnh. Bạn có thể chỉnh sửa trước khi lưu.
                    </div>
                </section>
                <Row gutter={[24, 12]}>
                    <Col xs={24} md={13}>
                        <h3 style={heading}>Nghĩa và phát âm</h3>
                        <Form.Item name="meaningVi" label="Nghĩa tiếng Việt" style={field}
                            rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập nghĩa tiếng Việt!' }]}>
                            <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} placeholder="Kiên cường, có khả năng phục hồi" />
                        </Form.Item>
                        <Row gutter={12}>
                            <Col span={12}>
                                <Form.Item name="phonetic" label="Phiên âm IPA" style={field}>
                                    <Input placeholder="/rɪˈzɪl.jənt/" />
                                </Form.Item>
                            </Col>
                            <Col span={12}>
                                <Form.Item name="partOfSpeech" label="Từ loại" style={field}>
                                    <Input placeholder="adjective" />
                                </Form.Item>
                            </Col>
                        </Row>
                        <Form.Item name="definitionEn" label="Định nghĩa tiếng Anh" style={field}>
                            <Input.TextArea rows={2} placeholder="Able to recover quickly from difficulties." />
                        </Form.Item>
                        <Form.Item name="collocations" label="Cụm từ thường gặp" style={field}>
                            <Input placeholder="highly resilient, a resilient economy" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={11}>
                        <section style={{ padding: 16, border: '1px solid #dce6f2', borderRadius: 16, overflowWrap: 'anywhere' }}>
                            <FlashcardImageCycler
                                imageUrl={selectedImageUrl || currentImageUrl}
                                candidateImages={candidateImages}
                                currentImageIndex={currentImageIndex}
                                isAiLoading={isAiLoading}
                                isChangingImage={isChangingImage}
                                onCycleNextImage={handleCycleNextImage}
                                onChangeImageUrl={(url) => setSelectedImageUrl(url)}
                            />

                            <Form.Item noStyle shouldUpdate>
                                {({ getFieldValue }) => (
                                    <div>
                                        <div style={{ fontSize: 23, fontWeight: 750, color: '#101f3d' }}>
                                            {getFieldValue('word') || 'Từ vựng'}
                                        </div>
                                        <div style={{ color: '#536986' }}>
                                            {[getFieldValue('phonetic'), getFieldValue('partOfSpeech')].filter(Boolean).join(' · ')}
                                        </div>
                                        <div style={{ marginTop: 6, color: '#087963', fontWeight: 600 }}>
                                            {getFieldValue('meaningVi') || 'Nghĩa tiếng Việt'}
                                        </div>
                                    </div>
                                )}
                            </Form.Item>
                        </section>
                    </Col>
                </Row>
                <h3 style={{ ...heading, borderTop: '1px solid #e4ebf4', paddingTop: 18, marginTop: 16 }}>Ví dụ và luyện tập</h3>
                <Row gutter={16}>
                    <Col xs={24} md={12}>
                        <Form.Item name="exampleSentence" label="Câu ví dụ" style={field}>
                            <Input.TextArea rows={2} placeholder="Children are remarkably resilient." />
                        </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                        <Form.Item name="exampleSentenceVi" label="Bản dịch tiếng Việt" style={field}>
                            <Input.TextArea rows={2} placeholder="Trẻ em có khả năng phục hồi đáng kinh ngạc." />
                        </Form.Item>
                    </Col>
                </Row>
                <Form.Item name="quizDistractors" label="Đáp án nhiễu cho bài trắc nghiệm"
                    extra="Nhập 5 phương án, ngăn cách bằng dấu |." style={{ marginBottom: 0 }}>
                    <Input placeholder="fragile | rigid | passive | careless | stubborn" />
                </Form.Item>
                <Form.Item name="audioUrl" hidden><Input /></Form.Item>
            </Form>
        </AppDrawer>
    );
};
