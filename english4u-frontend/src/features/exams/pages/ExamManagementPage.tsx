import { ExamAiGenerationDrawer } from '../components/management/ExamAiGenerationDrawer';
import { ExamVersionDrawer } from '../components/management/ExamVersionDrawer';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Grid, Empty, Modal, Table, message } from 'antd';
import { ExclamationCircleFilled } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useUrlFilters } from '@/shared/hooks';
import {
    useDeleteExamMutation,
    useExamsQuery,
    useExamStatsQuery,
    useGenerateExamFromPdfMutation,
    useUpdateExamStatusMutation,
} from '@/features/exams/hooks/useExamQueries';
import type { ExamDto } from '@/features/exams/types/exam.types';
import {
    pdfGenerationJobStore,
    usePdfGenerationJobStore,
    formatPdfGenerationErrorMessage,
} from '@/features/exams/components/pdfGenerationJob.store';
import { mapProgressStatus } from '@/features/exams/components/pdf-widget';
import { examService } from '@/features/exams/services/exam.service';
import { ExamManagementHeader } from '../components/management/ExamManagementHeader';
import { ExamOverviewStats } from '../components/management/ExamOverviewStats';
import { ExamFilterBar, type PublishFilter } from '../components/management/ExamFilterBar';
import { ExamPdfUploadDrawer } from '../components/management/ExamPdfUploadDrawer';
import { createExamColumns } from '../configs/exam.columns';
import { createTablePagination } from '@/components/AppPagination';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import { PageErrorState } from '@/components';

const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: { staggerChildren: 0.08 },
    },
};

const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0 },
};

interface ExamUrlFilters {
    search: string;
    skill: string;
    publish: PublishFilter;
    page: number;
    pageSize: number;
}

const DEFAULT_EXAM_FILTERS: ExamUrlFilters = {
    search: '',
    skill: 'ALL',
    publish: 'ALL',
    page: 1,
    pageSize: 10,
};

export const ExamManagement = ({ showAi = false }: { showAi?: boolean }) => {
    const navigate = useNavigate();
    const compact = !Grid.useBreakpoint().xl;
    const {
        filters,
        getSearchInputValue,
        setFilter,
        setFilters,
        resetFilters,
        hasActiveFilters,
    } = useUrlFilters<ExamUrlFilters>({
        defaultValues: DEFAULT_EXAM_FILTERS,
        pageKey: 'page',
    });

    const [isPdfDrawerOpen, setIsPdfDrawerOpen] = useState(false);
    const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
    const { job: pdfGenerationJob, openUploadModalTrigger } = usePdfGenerationJobStore();

    useEffect(() => {
        if (openUploadModalTrigger) {
            setIsPdfDrawerOpen(true);
            pdfGenerationJobStore.setOpenUploadModalTrigger(false);
        }
    }, [openUploadModalTrigger]);

    const isPublishedParam =
        filters.publish === 'PUBLISHED' ? true : filters.publish === 'DRAFT' ? false : undefined;

    const { data: pagedData, isLoading, isError, refetch } = useExamsQuery({
        search: filters.search.trim() || undefined,
        searchTerm: filters.search.trim() || undefined,
        skill: filters.skill !== 'ALL' ? filters.skill : undefined,
        isPublished: isPublishedParam,
        pageNumber: filters.page,
        pageSize: filters.pageSize,
    });

    const exams = useMemo(() => pagedData?.items ?? [], [pagedData?.items]);
    const totalCount = pagedData?.totalCount ?? 0;

    const { data: examStats, isError: statsFailed, isLoading: isStatsLoading } = useExamStatsQuery();

    const deleteMutation = useDeleteExamMutation();
    const updateStatusMutation = useUpdateExamStatusMutation();
    const generateFromPdfMutation = useGenerateExamFromPdfMutation();
    const isPdfGenerationLocked = pdfGenerationJob?.status === 'processing';
    const pdfJobPercent = Math.round(pdfGenerationJob?.progressPercent ?? 0);

    const examOverview = useMemo(() => {
        return {
            total: examStats?.totalExams ?? 0,
            published: examStats?.publishedExams ?? 0,
            draft: examStats?.draftExams ?? 0,
            avgDuration: examStats?.averageDurationMinutes ?? 0,
        };
    }, [examStats]);

    const skillFilterOptions = useMemo(
        () => ['READING', 'LISTENING', 'WRITING', 'SPEAKING'],
        []
    );

    const resetPdfForm = () => {
        setSelectedPdfFile(null);
        setIsPdfDrawerOpen(false);
    };

    const handleOpenPdfModal = () => {
        if (isPdfGenerationLocked) {
            message.warning('Đang tạo đề từ PDF. Vui lòng đợi trước khi tải tệp khác lên.');
            return;
        }

        setIsPdfDrawerOpen(true);
    };

    const handleStartGenerateFromPdf = () => {
        if (isPdfGenerationLocked) {
            message.warning('Đang có một tiến trình generate PDF chạy. Vui lòng chờ hoàn tất hoặc thất bại rồi thử lại.');
            return;
        }

        if (!selectedPdfFile) {
            message.warning('Vui lòng chọn file PDF trước khi bắt đầu.');
            return;
        }

        const fileToUpload = selectedPdfFile;
        const clientRequestId = crypto.randomUUID();
        pdfGenerationJobStore.setFile(fileToUpload);
        pdfGenerationJobStore.setJob({
            clientRequestId,
            uploadId: null,
            fileName: fileToUpload.name,
            status: 'processing',
            progressPercent: 1,
            stage: 'uploading',
            message: 'Đang upload file và khởi tạo tiến trình.',
            examId: null,
            passageNumber: null,
            totalPassages: null,
        });

        resetPdfForm();

        generateFromPdfMutation.mutate(
            { file: fileToUpload, clientRequestId },
            {
                onSuccess: (result) => {
                    pdfGenerationJobStore.updateJob((previous) => {
                        if (!previous || previous.clientRequestId !== clientRequestId) {
                            return previous;
                        }
                        return {
                            clientRequestId: previous.clientRequestId,
                            uploadId: result.uploadId,
                            fileName: previous.fileName ?? fileToUpload.name,
                            status: 'completed',
                            progressPercent: 100,
                            stage: 'completed',
                            message: `Hoàn tất tạo đề với ${result.questionCount} câu hỏi.`,
                            examId: result.examId,
                            passageNumber: previous.passageNumber ?? null,
                            totalPassages: result.passageCount,
                        };
                    });
                    message.success('Tạo đề từ PDF thành công.');
                },
                onError: (error: any) => {
                    if (error?.response?.status === 409) {
                        message.warning('Bạn đang có một tiến trình tạo đề khác đang chạy. Hệ thống đang đồng bộ tiến trình đó.');
                        void examService.getActivePdfGenerationJob().then((active) => {
                            if (active) {
                                const mappedStatus = mapProgressStatus(active.status);
                                pdfGenerationJobStore.setJob({
                                    clientRequestId: active.clientRequestId ?? null,
                                    uploadId: active.uploadId ?? null,
                                    fileName: 'uploaded.pdf',
                                    status: mappedStatus,
                                    progressPercent: Math.max(0, Math.min(100, active.progressPercent ?? 0)),
                                    stage: active.stage ?? 'processing',
                                    message: active.message ? formatPdfGenerationErrorMessage(active.message) : 'Đang xử lý PDF.',
                                    examId: active.examId ?? null,
                                    passageNumber: active.passageNumber ?? null,
                                    totalPassages: active.totalPassages ?? null,
                                });
                            }
                        }).catch(() => {});
                        return;
                    }

                    const apiMessage = error?.response?.data?.message;
                    const rawMessage = typeof apiMessage === 'string' ? apiMessage : 'Tạo đề từ PDF thất bại.';
                    const is503Error =
                        error?.response?.status === 503 ||
                        rawMessage.includes('503') ||
                        rawMessage.includes('Gemini native PDF extraction failed');
                    const store = pdfGenerationJobStore.getState();
                    const willRetry = is503Error && store.file && store.retryCount < 3;

                    const fallbackMessage = formatPdfGenerationErrorMessage(rawMessage);

                    pdfGenerationJobStore.updateJob((previous) => {
                        if (!previous || previous.clientRequestId !== clientRequestId) {
                            return previous;
                        }
                        return {
                            clientRequestId: previous.clientRequestId,
                            uploadId: previous.uploadId ?? null,
                            fileName: previous.fileName ?? fileToUpload.name,
                            status: 'failed',
                            progressPercent: previous.progressPercent ?? 0,
                            stage: 'failed',
                            message: fallbackMessage,
                            examId: previous.examId ?? null,
                            passageNumber: previous.passageNumber ?? null,
                            totalPassages: previous.totalPassages ?? null,
                        };
                    });

                    if (!willRetry) {
                        message.error(fallbackMessage);
                    }
                },
            }
        );
    };

    const [historyId, setHistoryId] = useState<string>();
    const history = exams.find(e => e.id === historyId);
    const handleEdit = useCallback((id: string) => {
        const existing = exams.find(e => e.id === id)?.versions?.find(v => !v.isArchived && !v.isPublished);
        navigate(`/admin/exams/edit/${existing?.id ?? id}`);
    }, [exams, navigate]);

    const handleToggleStatus = useCallback((id: string, isPublished: boolean) => {
        updateStatusMutation.mutate(
            { id, isPublished },
            {
                onSuccess: () => message.success(isPublished ? 'Đã công khai đề thi.' : 'Đã ngừng công khai đề thi.'),
                onError: (error: any) => {
                    const msg = error?.response?.data?.message || 'Cập nhật trạng thái thất bại.';
                    message.error(msg);
                },
            }
        );
    }, [updateStatusMutation]);

    const handleDelete = useCallback((exam: ExamDto) => {
        Modal.confirm({
            title: 'Xác nhận xóa đề thi',
            icon: <ExclamationCircleFilled />,
            content: (
                <span>
                    Gỡ <strong>{exam.title}</strong> khỏi kho đề? Đề có lượt thi hoặc nhiều phiên bản sẽ được lưu trữ cùng toàn bộ lịch sử. Đề còn lại sẽ bị xóa vĩnh viễn.
                </span>
            ),
            okText: 'Xóa',
            okType: 'danger',
            cancelText: 'Hủy',
            centered: true,
            onOk: async () => {
                try {
                    await deleteMutation.mutateAsync(exam.id);
                    message.success('Đã gỡ đề khỏi kho.');
                } catch (error: any) {
                    const apiMessage =
                        error?.response?.data?.message ||
                        error?.response?.data?.detail ||
                        error?.response?.data?.title;
                    const fallbackMessage =
                        error?.code === 'ECONNABORTED'
                            ? 'Xóa đề thi bị timeout.'
                            : typeof apiMessage === 'string'
                            ? apiMessage
                            : 'Xóa đề thi thất bại.';
                    message.error(fallbackMessage);
                }
            },
        });
    }, [deleteMutation]);

    const columns = useMemo(
        () =>
            createExamColumns({
                compact,
                onView: (id) => navigate(`/admin/exams/${id}`),
                onHistory: setHistoryId,
                onEdit: handleEdit,
                onDelete: handleDelete,
                onToggleStatus: handleToggleStatus,
                isStatusUpdating: (id) =>
                    updateStatusMutation.isPending && updateStatusMutation.variables?.id === id,
                isDeleting: (id) =>
                    deleteMutation.isPending && deleteMutation.variables === id,
            }),
        [compact, navigate, updateStatusMutation, deleteMutation, handleEdit, handleDelete, handleToggleStatus]
    );

    return (
        <>
            <ExamVersionDrawer
                history={history}
                publishing={updateStatusMutation.isPending}
                onClose={() => setHistoryId(undefined)}
                onEdit={handleEdit}
                onView={id => navigate(`/admin/exams/${id}`)}
                onPublish={id => handleToggleStatus(id, true)}
            />
            <motion.div
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="@container mx-auto grid max-w-[1500px] min-w-0 grid-cols-1 gap-5 text-[#101f3d]"
            >
                <motion.div variants={itemVariants} className="overflow-hidden rounded-2xl border border-[#dfe7f2] bg-white">
                    <ExamManagementHeader
                        isPdfGenerationLocked={isPdfGenerationLocked}
                        pdfJobPercent={pdfJobPercent}
                        onGenerateAi={() => navigate('/admin/exams/generate-ai')}
                        onOpenPdfModal={handleOpenPdfModal}
                        onCreateExam={() => navigate('/admin/exams/create')}
                    />
                    <ExamOverviewStats overview={examOverview} isLoading={isStatsLoading} failed={statsFailed} />
                </motion.div>

                <motion.div variants={itemVariants} className="min-w-0 rounded-2xl border border-[#dfe7f2] bg-white p-4 @[700px]:p-6">
                    <section className="@container">
                        <h2 className="mb-4 text-lg font-bold">{isLoading || isError ? 'Danh sách đề thi' : totalCount.toLocaleString('vi-VN') + ' đề thi'}</h2>
                        <ExamFilterBar
                            searchText={getSearchInputValue('search')}
                            onSearchTextChange={(val) => setFilter('search', val)}
                            filterSkill={filters.skill}
                            onFilterSkillChange={(val) => setFilter('skill', val)}
                            skillFilterOptions={skillFilterOptions}
                            publishFilter={filters.publish}
                            onPublishFilterChange={(val) => setFilter('publish', val)}
                            hasActiveFilter={hasActiveFilters}
                            onResetFilters={resetFilters}
                        />

                        {isError ? (
                            <PageErrorState
                                title="Không thể tải danh sách đề thi"
                                subTitle="Đã có sự cố khi kết nối đến máy chủ. Vui lòng bấm thử lại."
                                status="warning"
                                onRetry={() => refetch()}
                                bordered={false}
                            />
                        ) : (
                            <Table
                                rowKey="id"
                                columns={columns}
                                dataSource={exams}
                                loading={isLoading}
                                tableLayout="fixed"
                                showHeader={!compact}
                                size={compact ? 'small' : 'large'}
                                pagination={createTablePagination({
                                    current: filters.page,
                                    pageSize: filters.pageSize,
                                    total: totalCount,
                                    onChange: (page, size) => {
                                        setFilters({ page, pageSize: size });
                                    },
                                    entityLabel: 'đề thi',
                                    variant: 'admin',
                                })}
                                locale={{
                                    emptyText: (
                                        <Empty
                                            image={APP_EMPTY_IMAGE}
                                            imageStyle={{ height: 96 }}
                                            description={<span style={{ color: '#94a3b8' }}>Chưa có đề thi phù hợp bộ lọc.</span>}
                                        />
                                    ),
                                }}
                            />
                        )}
                    </section>
                </motion.div>
            </motion.div>

            {showAi && <ExamAiGenerationDrawer />}
            <ExamPdfUploadDrawer
                open={isPdfDrawerOpen}
                selectedPdfFile={selectedPdfFile}
                isPdfGenerationLocked={isPdfGenerationLocked}
                isPending={generateFromPdfMutation.isPending}
                onSelectFile={setSelectedPdfFile}
                onCancel={resetPdfForm}
                onStartGenerate={handleStartGenerateFromPdf}
            />
        </>
    );
};

export const ExamManagementPage = ExamManagement;
