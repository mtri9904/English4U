import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Modal, FloatButton, Input, InputNumber, Select, Tag, message } from 'antd';
import {
    FileTextOutlined,
    SaveOutlined,
    VerticalAlignTopOutlined,
    ReadOutlined,
    CustomerServiceOutlined,
    EditOutlined,
    AudioOutlined,
} from '@ant-design/icons';
import { ExamToolbar, ExamContents } from '../components/ExamWorkspace';
import { useNavigate, useParams } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import { useUnsavedChangesWarning } from '@/shared/hooks';
import {
    useCreateExamMutation,
    useExamDetailQuery,
    useGenerateListeningTranscriptMutation,
    useUpdateExamMutation,
} from '@/features/exams/hooks/useExamQueries';
import { uploadToCloudinary } from '@/shared/lib/cloudinary';
import type { TiptapQxEditorRef } from '@/features/exams/components/TiptapQxEditor';
import type { CreateExamDto, CreateQuestionGroupDto, CreateSectionDto } from '@/features/exams/types/exam.types';
import type { SkillType } from '@/features/exams/components/questionTypes';
import {
    emptySection,
    countObjectiveQuestions,
    countSectionQuestions,
    EXAM_LIMITS,
    normalizeListeningPartsToSharedAudio,
    getSharedListeningAudioUrl,
    normalizeObjectiveQuestionPointsForSubmit,
    sanitizeSpeakingSectionsForSubmit,
    getDefaultDurationForSkill,
    validateExamStructureLimits,
} from '@/features/exams/components/exam-editor/examEditor.helpers';
import { serializeListeningTranscriptData, splitListeningTranscriptSegmentsByPart } from '@/shared/lib/listeningTranscript';
import {
    ListeningSectionEditor,
    ReadingSectionEditor,
    SpeakingSectionEditor,
    WritingSectionEditor,
} from '@/features/exams/components/exam-editor/SectionEditors';
import { getCleanPastedInputValue } from '@/shared/utils/input';
import { getEffectiveMcqGroupType, normalizeSkillType, inferQuestionGroupOptionLabelType } from '@/shared/lib/examDisplay';

const normalizeQuestionGroupType = (group: CreateQuestionGroupDto): CreateQuestionGroupDto => {
    const effectiveType = getEffectiveMcqGroupType({
        groupType: group.groupType,
        contentData: group.contentData,
        questionCount: group.questions.length,
        hasQuestionContent: group.questions.some((question) => !!question.content?.trim()),
    });

    const labelType = inferQuestionGroupOptionLabelType(group);

    return {
        ...group,
        groupType: effectiveType || group.groupType,
        optionLabelType: labelType,
    };
};

const normalizeSectionQuestionTypes = (section: CreateSectionDto): CreateSectionDto => ({
    ...section,
    readingPassages: section.readingPassages?.map((passage) => ({
        ...passage,
        questionGroups: passage.questionGroups.map(normalizeQuestionGroupType),
    })),
    listeningParts: section.listeningParts?.map((part) => ({
        ...part,
        questionGroups: part.questionGroups.map(normalizeQuestionGroupType),
    })),
});

export const ExamEditorPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const isEdit = !!id;
    const activeEditorRef = useRef<TiptapQxEditorRef | null>(null);

    const { data: initialData, isLoading: isLoadingData, error: loadError, refetch: refetchDetail } = useExamDetailQuery(id || '');
    const createMutation = useCreateExamMutation();
    const updateMutation = useUpdateExamMutation();
    const generateListeningTranscriptMutation = useGenerateListeningTranscriptMutation();

    const [uploading, setUploading] = useState(false);
    const [globalAudioUrl, setGlobalAudioUrl] = useState<string | null>(null);
    const [isGeneratingTranscript, setIsGeneratingTranscript] = useState(false);

    const [form, setForm] = useState<CreateExamDto>({
        title: '',
        description: '',
        durationMinutes: 60,
        totalPoints: 0,
        examType: 'IELTS',
        isPublished: false,
        sections: [emptySection('Reading')],
    });

    // Unsaved changes dirty tracking & blocker
    const [isDirty, setIsDirty] = useState(false);
    const initialFormSnapshotRef = useRef<string>('');
    const [saved, setSaved] = useState(false);

    const { ConfirmationModal } = useUnsavedChangesWarning({
        isDirty,
        enabled: !saved,
        title: isEdit ? 'Hủy chỉnh sửa đề thi?' : 'Hủy tạo đề thi mới?',
        message: 'Bạn có các thay đổi chưa được lưu trong đề thi. Nếu rời khỏi trang lúc này, tất cả dữ liệu câu hỏi và nội dung vừa nhập sẽ bị mất hoàn toàn. Bạn có chắc chắn muốn rời đi?',
        confirmText: 'Rời khỏi trang',
        cancelText: 'Tiếp tục chỉnh sửa',
    });

    // Let React Router register the disabled blocker before redirecting.
    useEffect(() => {
        if (saved) navigate('/admin/exams', { replace: true });
    }, [saved, navigate]);

    useEffect(() => {
        if (isEdit && initialData) {
            const rawFirstSection = (initialData.sections?.[0] as CreateSectionDto | undefined) ?? emptySection('Reading');
            const firstSectionSkill = (normalizeSkillType(rawFirstSection.skillType) || 'Reading') as SkillType;
            const firstSection = normalizeSectionQuestionTypes({ ...rawFirstSection, skillType: firstSectionSkill });
            const loadedForm: CreateExamDto = {
                title: initialData.title,
                description: initialData.description || '',
                durationMinutes: initialData.durationMinutes || 60,
                totalPoints: initialData.totalPoints || 0,
                examType: initialData.examType || 'IELTS',
                isPublished: false,
                sections: [{ ...firstSection, orderIndex: 0 }],
            };
            setForm(loadedForm);
            initialFormSnapshotRef.current = JSON.stringify(loadedForm);
            setIsDirty(false);

            const allAudios = (firstSection.listeningParts || [])
                .map((part: any) => part.audioUrl);
            setGlobalAudioUrl(allAudios.find((audio: string) => !!audio)?.trim() || null);
        } else if (!isEdit) {
            const defaultEmptyForm: CreateExamDto = {
                title: '',
                description: '',
                durationMinutes: 60,
                totalPoints: 0,
                examType: 'IELTS',
                isPublished: false,
                sections: [emptySection('Reading')],
            };
            initialFormSnapshotRef.current = JSON.stringify(defaultEmptyForm);
            setIsDirty(false);
        }
    }, [isEdit, initialData]);

    // Check dirty state when form values change
    useEffect(() => {
        if (initialFormSnapshotRef.current && !saved) {
            const currentSnapshot = JSON.stringify(form);
            setIsDirty(currentSnapshot !== initialFormSnapshotRef.current);
        }
    }, [form, saved]);

    const updateForm = (partial: Partial<CreateExamDto>) => setForm((prev) => ({ ...prev, ...partial }));

    const updateSection = (sIdx: number, partial: Partial<CreateSectionDto>) => {
        setForm((prev) => ({
            ...prev,
            sections: prev.sections.map((section, index) => (index === sIdx ? { ...section, ...partial } : section)),
        }));
    };

    const handleGenerateListeningTranscript = async (audioUrl: string, listeningParts?: CreateSectionDto['listeningParts']) => {
        if (!audioUrl.trim()) {
            throw new Error('Chưa có audio URL để tạo transcript.');
        }

        try {
            const result = await generateListeningTranscriptMutation.mutateAsync({
                audioUrl: audioUrl.trim(),
                language: 'en',
            });

            const partCount = Math.max(1, listeningParts?.length ?? 1);
            const splitResult = splitListeningTranscriptSegmentsByPart(result.segments, partCount);
            message.success(
                splitResult.usedDetectedBoundaries
                    ? `Đã sinh ${result.segmentCount} transcript segments và chia thành ${partCount} part. AI review sẽ tự suy luận evidence/replay theo part + câu hỏi + đáp án.`
                    : `Đã sinh ${result.segmentCount} transcript segments. Chưa thấy marker chia part rõ, AI review sẽ fallback suy luận trong transcript audio.`,
            );
            return splitResult.segmentsByPart.map((partSegments) => serializeListeningTranscriptData({
                segments: partSegments,
            }));
        } catch (error: any) {
            throw new Error(error?.response?.data?.message || 'Không thể generate transcript từ audio.');
        }
    };

    const handleSubmit = async () => {
        if (!form.title.trim()) {
            message.warning('Vui lòng nhập tên đề thi!');
            return;
        }

        let currentSections = form.sections;

        // Auto-generate listening transcript for Listening sections that have audio but lack transcriptData
        for (let sIdx = 0; sIdx < currentSections.length; sIdx++) {
            const section = currentSections[sIdx];
            if ((normalizeSkillType(section.skillType) || 'Reading') === 'Listening') {
                const parts = section.listeningParts ?? [];
                const audioUrl = (globalAudioUrl || getSharedListeningAudioUrl(parts) || '').trim();
                const needsTranscript = !!audioUrl && parts.length > 0 && parts.some((p) => !p.transcriptData?.trim());

                if (needsTranscript) {
                    setIsGeneratingTranscript(true);
                    const hideLoading = message.loading({
                        content: 'Đang phân tích audio và tạo transcript timestamp cho AI gia sư...',
                        duration: 0,
                    });

                    try {
                        const transcriptDataByPart = await handleGenerateListeningTranscript(audioUrl, parts);
                        const updatedParts = parts.map((part, index) => ({
                            ...part,
                            audioUrl,
                            transcriptData: transcriptDataByPart[index] ?? transcriptDataByPart[0] ?? '',
                        }));

                        const updatedSection = {
                            ...section,
                            listeningParts: updatedParts,
                        };

                        currentSections = currentSections.map((s, idx) =>
                            idx === sIdx ? updatedSection : s
                        );

                        setForm((prev) => ({
                            ...prev,
                            sections: prev.sections.map((s, idx) =>
                                idx === sIdx ? updatedSection : s
                            ),
                        }));
                    } catch (error: any) {
                        message.error(error?.message || 'Không thể tạo transcript cho audio đề thi.');
                        return;
                    } finally {
                        hideLoading();
                        setIsGeneratingTranscript(false);
                    }
                }
            }
        }

        // Check if Listening exam has audio before allowing public
        for (const section of currentSections) {
            if ((normalizeSkillType(section.skillType) || 'Reading') === 'Listening') {
                const parts = section.listeningParts ?? [];
                const audioUrl = (globalAudioUrl || getSharedListeningAudioUrl(parts) || '').trim();
                if (form.isPublished && !audioUrl) {
                    message.error('Đề thi kỹ năng Listening bắt buộc phải có file audio trước khi công khai.');
                    return;
                }
            }
        }

        const normalizedSections = normalizeObjectiveQuestionPointsForSubmit(
            sanitizeSpeakingSectionsForSubmit(
                currentSections
                    .map(normalizeSectionQuestionTypes)
                    .map((section) => (
                        section.skillType === 'Listening'
                            ? { ...section, listeningParts: normalizeListeningPartsToSharedAudio(section.listeningParts ?? []) }
                            : section
                    )),
            ),
        );
        const submitData: CreateExamDto = {
            ...form,
            totalPoints: countObjectiveQuestions(normalizedSections),
            sections: [...normalizedSections, ...((initialData?.sections ?? []).slice(1) as CreateSectionDto[])],
        };
        const limitErrors = validateExamStructureLimits(submitData);
        if (limitErrors.length > 0) {
            message.error(limitErrors[0]);
            return;
        }

        try {
            if (isEdit && id) {
                await updateMutation.mutateAsync({ id, data: submitData });
                message.success('Đã lưu bản nháp. Bạn có thể xuất bản trong danh sách đề thi.');
            } else {
                await createMutation.mutateAsync(submitData);
                message.success('Tạo đề thi thành công!');
            }
            setSaved(true);
        } catch (error: any) {
            const apiMessage = error?.response?.data?.message;
            message.error(typeof apiMessage === 'string' ? apiMessage : (isEdit ? 'Cập nhật đề thi thất bại!' : 'Tạo đề thi thất bại!'));
        }
    };

    const handleUploadFile = async (file: File, type: 'image' | 'video' | 'raw' | 'auto') => {
        setUploading(true);
        try {
            const url = await uploadToCloudinary(file, type);
            message.success('Upload thành công!');
            return url;
        } catch {
            message.error('Upload thất bại!');
            return '';
        } finally {
            setUploading(false);
        }
    };

    const renderSectionContent = (section: CreateSectionDto, sIdx: number) => {
        const skill = (normalizeSkillType(section.skillType) || 'Reading') as SkillType;

        switch (skill) {
            case 'Reading':
                return (
                    <ReadingSectionEditor
                        section={section}
                        sIdx={sIdx}
                        updateSection={updateSection}
                        activeEditorRef={activeEditorRef}
                        uploading={uploading}
                        handleUploadFile={handleUploadFile}
                    />
                );
            case 'Listening':
                return (
                    <ListeningSectionEditor
                        section={section}
                        sIdx={sIdx}
                        updateSection={updateSection}
                        uploading={uploading}
                        globalAudioUrl={globalAudioUrl}
                        setGlobalAudioUrl={setGlobalAudioUrl}
                        handleUploadFile={handleUploadFile}
                        activeEditorRef={activeEditorRef}
                    />
                );
            case 'Writing':
                return (
                    <WritingSectionEditor
                        section={section}
                        sIdx={sIdx}
                        updateSection={updateSection}
                        uploading={uploading}
                        handleUploadFile={handleUploadFile}
                    />
                );
            case 'Speaking':
                return (
                    <SpeakingSectionEditor
                        section={section}
                        sIdx={sIdx}
                        updateSection={updateSection}
                    />
                );
            default:
                return null;
        }
    };

    if (isEdit && isLoadingData) {
        return <PageLoadingState type="spin" tip="Đang tải dữ liệu đề thi..." />;
    }

    if (isEdit && loadError) {
        return (
            <div style={{ maxWidth: 640, margin: '60px auto' }}>
                <PageErrorState
                    status="error"
                    title="Lỗi tải dữ liệu đề thi"
                    error={loadError}
                    onRetry={() => refetchDetail()}
                    backUrl="/admin/exams"
                    backText="Quay lại danh sách"
                />
            </div>
        );
    }

    const activeSection = form.sections[0] ?? emptySection('Reading');
    const activeSkill = (normalizeSkillType(activeSection.skillType) || 'Reading') as SkillType;
    const activeObjectiveQuestionCount = countSectionQuestions(activeSection, activeSkill);
    const activeQuestionLimit = activeSkill === 'Reading'
        ? EXAM_LIMITS.Reading.questions
        : activeSkill === 'Listening'
            ? EXAM_LIMITS.Listening.questions
            : null;
    const hasLegacyMultiSection = (initialData?.sections?.length ?? 0) > 1;

    const handleChangeSkill = (value: SkillType) => {
        setGlobalAudioUrl(null);
        updateForm({
            durationMinutes: getDefaultDurationForSkill(value),
            sections: [{ ...emptySection(value), orderIndex: 0 }],
        });
    };

    const busy = isGeneratingTranscript || createMutation.isPending || updateMutation.isPending;
    const makesDraft = isEdit && (initialData?.isPublished || initialData?.isArchived);
    const selectSkill = (skill: SkillType) => {
        if (skill === activeSkill || busy) return;
        if (!globalAudioUrl && JSON.stringify(activeSection) === JSON.stringify(emptySection(activeSkill))) {
            handleChangeSkill(skill);
            return;
        }
        Modal.confirm({
            title: `Đổi sang ${skill}?`,
            content: `Nội dung ${activeSkill} đang soạn sẽ bị xóa khỏi biểu mẫu và thời gian làm bài sẽ được đặt lại.`,
            okText: 'Đổi kỹ năng',
            okButtonProps: { danger: true },
            cancelText: 'Giữ nguyên',
            onOk: () => handleChangeSkill(skill),
        });
    };

    return (
        <div className="@container mx-auto grid max-w-[1280px] grid-cols-1 gap-5 pb-10 text-[#102853]">
            <ExamToolbar title={isEdit ? 'Chỉnh sửa đề thi' : 'Tạo đề thi mới'} busy={busy}
                subtitle={`${form.examType} · ${activeSkill} · ${isDirty ? 'Chưa lưu thay đổi' : isEdit ? 'Phiên bản ' + (initialData?.versionNumber ?? 1) : 'Đề mới'}`}>
                <Button size="large" disabled={saved || busy} onClick={() => navigate('/admin/exams')}>Hủy</Button>
                <Button size="large" type="primary" icon={<SaveOutlined />} loading={busy}
                    disabled={saved || busy} onClick={handleSubmit}
                    className="border-transparent! bg-[#ffca55]! font-semibold! text-[#102853]! hover:bg-[#ffdb85]!">
                    {isGeneratingTranscript ? 'Đang tạo bản chép lời…' : makesDraft ? 'Lưu thành bản nháp' : isEdit ? 'Lưu thay đổi' : 'Lưu đề thi'}
                </Button>
            </ExamToolbar>
            {isEdit && (initialData?.isPublished || initialData?.isArchived) && (
                <Alert
                    type="warning"
                    showIcon
                    message="Chỉnh sửa trên bản nháp"
                    description="Khi lưu, hệ thống tạo bản nháp mới. Các lượt thi hiện có vẫn giữ nguyên nội dung."
                    style={{ marginBottom: 16 }}
                />
            )}
            <section className="rounded-2xl border border-[#dbe5f3] bg-white p-4 @[720px]:p-6">
                <h2 className="mb-5 flex items-center gap-2 text-lg font-bold"><FileTextOutlined className="text-blue-700!" /> Thông tin đề thi</h2>
                <div className="grid grid-cols-2 gap-4 @[720px]:grid-cols-[1fr_150px_170px] [&_label]:mb-2 [&_label]:block [&_label]:font-semibold">
                    <div className="col-span-2 min-w-0 @[720px]:col-span-1">
                        <label htmlFor="exam-title">Tên đề thi <span className="text-red-600">*</span></label>
                            <Input id="exam-title" size="large" aria-required value={form.title} onPaste={e => {
                                const newVal = getCleanPastedInputValue(e, form.title || '');
                                if (newVal === null) return;
                                updateForm({ title: newVal });
                            }} onChange={(event) => updateForm({ title: event.target.value })} placeholder="VD: IELTS Mock Test 2026" />
                    </div>
                    <div>
                        <label htmlFor="exam-type">Loại đề</label>
                        <Select id="exam-type" size="large" className="w-full" value={form.examType}
                            onChange={value => updateForm({ examType: value })} options={[{ label: 'IELTS', value: 'IELTS' }]} />
                    </div>
                    <div>
                        <label htmlFor="exam-duration">Thời gian (phút)</label>
                        <InputNumber id="exam-duration" size="large" value={form.durationMinutes} min={1}
                            onChange={value => updateForm({ durationMinutes: value ?? 60 })} style={{ width: '100%' }} />
                    </div>
                    <div className="col-span-full">
                        <label htmlFor="exam-description">Mô tả <span className="font-normal text-slate-500">(tùy chọn)</span></label>
                    <Input.TextArea id="exam-description"
                        value={form.description}
                        onPaste={e => {
                            const newVal = getCleanPastedInputValue(e, form.description || '');
                            if (newVal === null) return;
                            updateForm({ description: newVal });
                        }}
                        onChange={(event) => updateForm({ description: event.target.value })}
                        placeholder="Mô tả đề thi..."
                        autoSize={{ minRows: 2, maxRows: 4 }}
                    />
                    </div>
                    <fieldset className="col-span-full min-w-0">
                        <legend className="mb-2 font-semibold">Kỹ năng</legend>
                        <div className="grid grid-cols-2 gap-2 @[600px]:grid-cols-4">
                            {([
                                ['Reading', ReadOutlined, 'text-emerald-700'],
                                ['Listening', CustomerServiceOutlined, 'text-indigo-600'],
                                ['Writing', EditOutlined, 'text-amber-700'],
                                ['Speaking', AudioOutlined, 'text-rose-600'],
                            ] as const).map(([skill, Icon, tone]) => (
                                <button key={skill} type="button" aria-pressed={skill === activeSkill} disabled={busy}
                                    onClick={() => selectSkill(skill)}
                                    className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 font-semibold hover:border-blue-400 aria-pressed:border-blue-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-700 aria-pressed:ring-1 aria-pressed:ring-blue-600">
                                    <Icon className={`text-lg ${tone}`} /> {skill}
                                </button>
                            ))}
                        </div>
                    </fieldset>
                </div>
            </section>
            {hasLegacyMultiSection && (
                <Alert
                    type="info"
                    showIcon
                    style={{ borderRadius: 12 }}
                    message="Đề thi tích hợp nhiều kỹ năng"
                    description={`Hệ thống quản lý đề thi theo chuẩn từng kỹ năng riêng biệt. Bạn đang chỉnh sửa phần thi chính (${activeSkill}).`}
                />
            )}

            <ExamContents section={activeSection} skill={activeSkill}>
                {activeQuestionLimit != null && (
                    <Tag color={activeObjectiveQuestionCount > activeQuestionLimit ? 'red' : 'blue'}>
                        {activeObjectiveQuestionCount}/{activeQuestionLimit} câu
                    </Tag>
                )}
            </ExamContents>
            <div key={activeSkill} className="min-w-0">{renderSectionContent(activeSection, 0)}</div>
            {/* Unsaved Changes Confirmation Modal */}
            <ConfirmationModal />

            <FloatButton.BackTop
                type="primary"
                shape="circle"
                style={{ right: 40, bottom: 40, width: 48, height: 48 }}
                icon={<VerticalAlignTopOutlined style={{ fontSize: 20 }} />}
                tooltip={<div>Lên đầu trang</div>}
            />
        </div>
    );
};
