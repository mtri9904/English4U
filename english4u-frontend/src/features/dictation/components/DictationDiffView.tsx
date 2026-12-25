import React from 'react';
import { Space, Tag, Typography } from 'antd';
import { ArrowRightOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { motion, AnimatePresence } from 'framer-motion';
import type { SentenceEvaluation } from '../types/dictation.types';

const { Text } = Typography;

export interface DictationDiffViewProps {
    isChecked: boolean;
    evaluation?: SentenceEvaluation | null;
    targetSentence?: string;
}

export const DictationDiffView: React.FC<DictationDiffViewProps> = ({
    isChecked,
    evaluation,
    targetSentence,
}) => {
    return (
        <AnimatePresence>
            {isChecked && evaluation && (
                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    style={{
                        padding: '18px 22px',
                        borderRadius: 16,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        marginBottom: 20,
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 12,
                        }}
                    >
                        <Space wrap size={8}>
                            <Text strong style={{ fontSize: 14, color: '#334155' }}>
                                Kết quả đối chiếu chi tiết:
                            </Text>
                            <Tag
                                color={
                                    evaluation.accuracyPercent >= 85
                                        ? 'success'
                                        : evaluation.accuracyPercent >= 60
                                        ? 'warning'
                                        : 'error'
                                }
                                style={{ fontWeight: 700, borderRadius: 6 }}
                            >
                                Độ chính xác: {evaluation.accuracyPercent}%
                            </Tag>
                        </Space>

                    </div>
                    <DictationTokens evaluation={evaluation} sentence={targetSentence} />

                    {/* Target Sentence Display */}
                    {targetSentence && (
                        <div
                            style={{
                                borderTop: '1px solid #e2e8f0',
                                paddingTop: 10,
                                marginTop: 10,
                            }}
                        >
                            <Text type="secondary" style={{ fontSize: 13, overflowWrap: 'anywhere' }}>
                                <CheckCircleOutlined style={{ color: '#16a34a' }} />
                                <span>Câu gốc chuẩn: <strong data-dictation-word>{targetSentence}</strong></span>
                            </Text>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
};


export function DictationTokens({ evaluation, sentence }: { evaluation: SentenceEvaluation; sentence?: string }) {
    return (
        <div data-flashcard-context={sentence} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 6px', alignItems: 'baseline',
            overflowWrap: 'anywhere', marginBottom: 12, fontWeight: 600 }}>
            {evaluation.tokens.map(({ id, word, status, targetWord }) => {
                if (status === 'correct') {
                    return <span key={id} data-dictation-word style={{ color: '#047857' }}>{word}</span>;
                }
                const missing = status === 'missing' || status === 'blindspot';
                return (
                    <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6,
                        maxWidth: '100%', padding: '2px 7px', borderRadius: 6,
                        background: missing ? '#fef3c7' : '#fee2e2', color: missing ? '#92400e' : '#b91c1c' }}>
                        {missing && <small>Thiếu</small>}
                        {status === 'extra' && <small>Thừa</small>}
                        {word && <del>{word}</del>}
                        {status === 'incorrect' && <ArrowRightOutlined aria-label="sửa thành" style={{ fontSize: 12 }} />}
                        {targetWord && <strong data-dictation-word style={{ color: '#172554' }}>{targetWord}</strong>}
                    </span>
                );
            })}
        </div>
    );
}
