import { Tag, Empty, Button, FloatButton, Alert } from 'antd';
import { ExamContents, ExamToolbar } from '../components/ExamWorkspace';
import { useParams, useNavigate } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { useExamDetailQuery } from '@/features/exams/hooks/useExamQueries';
import { ClockCircleOutlined, EditOutlined, VerticalAlignTopOutlined } from '@ant-design/icons';
import { renderFormattedText } from '../utils/examDetail.utils';
import { ExamDetailSectionView } from '../components/exam-detail/ExamDetailSectionView';

export const ExamDetailPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { data: exam, isLoading, error, refetch } = useExamDetailQuery(id ?? '');

    if (isLoading) {
        return <PageLoadingState type="spin" tip="Đang tải chi tiết đề thi..." />;
    }

    if (error) {
        return (
            <PageErrorState
                title="Không thể tải chi tiết đề thi"
                error={error}
                onRetry={() => refetch()}
                backUrl="/admin/exams"
                backText="Quay về danh sách"
            />
        );
    }

    if (!exam) {
        return (
            <div style={{ padding: '40px', textAlign: 'center' }}>
                <Empty image={APP_EMPTY_IMAGE} imageStyle={{ height: 88 }} description="Không tìm thấy đề thi" />
                <Button type="primary" onClick={() => navigate('/admin/exams')} style={{ marginTop: 16 }}>
                    Quay về danh sách
                </Button>
            </div>
        );
    }

    const primarySection = exam.sections[0];
    const hasLegacyMultiSection = exam.sections.length > 1;
    const primarySkill = (primarySection?.skillType ?? '').trim().toUpperCase();
    const isObjectiveSection = primarySkill === 'READING' || primarySkill === 'LISTENING';
    const scoreSummaryLabel = isObjectiveSection
        ? `Tổng số câu: ${exam.totalPoints ?? '—'}`
        : '';

    return (
        <div className="@container mx-auto grid max-w-[1280px] grid-cols-1 gap-5 pb-10 text-[#102853]">
            <ExamToolbar title="Chi tiết đề thi"
                subtitle={`${exam.examType} · ${primarySection?.skillType ?? 'Chưa chọn kỹ năng'}`}>
                <Button type="primary" size="large" icon={<EditOutlined />}
                    className="border-transparent! bg-[#ffca55]! font-semibold! text-[#102853]! hover:bg-[#ffdb85]!"
                    onClick={() => navigate(`/admin/exams/edit/${exam.draftId ?? id}`)}>
                    {exam.draftId ? 'Chỉnh sửa bản nháp' : 'Chỉnh sửa đề thi'}
                </Button>
            </ExamToolbar>
            <section className="rounded-2xl border border-[#dbe5f3] bg-white p-4 [overflow-wrap:anywhere] @[720px]:p-6">
                <div className="mb-3 flex flex-wrap items-center gap-3">
                    <Tag color={exam.isArchived ? 'default' : exam.isPublished ? 'green' : 'gold'}>
                        V{exam.versionNumber ?? 1} · {exam.isArchived ? 'Đã lưu trữ' : exam.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
                    </Tag>
                    <span><ClockCircleOutlined /> {exam.durationMinutes ?? '—'} phút</span>
                    {scoreSummaryLabel && <span>{scoreSummaryLabel}</span>}
                </div>
                <h2 className="text-xl font-bold leading-snug @[720px]:text-2xl">{exam.title}</h2>
                {exam.description && <div className="mt-2 whitespace-pre-wrap leading-6 text-slate-600">{renderFormattedText(exam.description)}</div>}
            </section>
            {hasLegacyMultiSection && (
                <Alert
                    type="info"
                    showIcon
                    style={{ borderRadius: '16px', marginBottom: '16px' }}
                    message="Đề thi tích hợp nhiều kỹ năng"
                    description={`Đề thi này bao gồm ${exam.sections.length} phần thi kỹ năng. Chi tiết bên dưới đang hiển thị theo phần thi chính (${primarySection?.skillType || 'Kỹ năng chính'}).`}
                />
            )}

            {primarySection && <ExamContents section={primarySection} skill={primarySkill} />}
            <div className="min-w-0 [overflow-wrap:anywhere]">
                {primarySection ? (
                    <>
                        {primarySection.title && primarySection.title.toLowerCase() !== `${primarySkill.toLowerCase()} section` && (
                            <h3 className="mb-3 text-lg font-semibold">{primarySection.title}</h3>
                        )}
                        <ExamDetailSectionView section={primarySection} />
                    </>
                ) : (
                    <Empty image={APP_EMPTY_IMAGE} imageStyle={{ height: 88 }} description="Đề thi chưa có nội dung." />
                )}
                <FloatButton.BackTop
                    type="primary"
                    shape="circle"
                    style={{ right: 40, bottom: 40, width: 48, height: 48 }}
                    icon={<VerticalAlignTopOutlined style={{ fontSize: 20 }} />}
                    tooltip={<div>Lên đầu trang</div>}
                />
            </div>
        </div>
    );
};
