import type { ColumnsType } from 'antd/es/table';
import { Button, Switch, Tag, Tooltip } from 'antd';
import {
    DeleteOutlined,
    EditOutlined,
    EyeOutlined,
    HistoryOutlined,
} from '@ant-design/icons';
import type { ExamDto } from '../types/exam.types';
import { skillColors } from '../constants/exam.constants';
import { getPrimarySkill } from '../utils/exam.utils';

export interface CreateExamColumnsOptions {
    compact: boolean;
    onView: (id: string) => void;
    onHistory: (id: string) => void;
    onEdit: (id: string) => void;
    onDelete: (exam: ExamDto) => void;
    onToggleStatus: (id: string, isPublished: boolean) => void;
    isStatusUpdating: (id: string) => boolean;
    isDeleting: (id: string) => boolean;
}

export const createExamColumns = ({
    compact,
    onView,
    onHistory,
    onEdit,
    onDelete,
    onToggleStatus,
    isStatusUpdating,
    isDeleting,
}: CreateExamColumnsOptions): ColumnsType<ExamDto> => {
    const title = (exam: ExamDto) => (
        <div className="min-w-0">
            <button type="button" className="cursor-pointer text-left font-semibold text-[#101f3d] hover:text-blue-700 [overflow-wrap:anywhere]"
                onClick={() => onView(exam.id)}>{exam.title}</button>
            {exam.description?.trim() && <p className="mt-1 truncate text-xs text-slate-500" title={exam.description}>{exam.description}</p>}
        </div>
    );
    const skill = (exam: ExamDto) => {
        const name = getPrimarySkill(exam);
        return <Tag color={skillColors[name] || 'default'} className="m-0!">{name || 'Chưa có'}</Tag>;
    };
    const duration = (exam: ExamDto) => exam.durationMinutes ? `${exam.durationMinutes} phút` : '—';
    const date = (exam: ExamDto) => new Date(exam.createdAt).toLocaleDateString('vi-VN');
    const status = (exam: ExamDto) => (
        <Switch aria-label={'Xuất bản ' + exam.title} checked={exam.isPublished}
            checkedChildren="Đã xuất bản" unCheckedChildren="Nháp"
            onChange={checked => onToggleStatus(exam.id, checked)} loading={isStatusUpdating(exam.id)} />
    );
    const history = (exam: ExamDto) => (
        <Button type="link" size="small" className="px-0!" icon={<HistoryOutlined />}
            aria-label={'Lịch sử phiên bản ' + exam.title} onClick={() => onHistory(exam.id)}>
            V{exam.versionNumber ?? 1}
            {exam.isPublished && exam.versions?.some(v => !v.isArchived && !v.isPublished) && ' · Có nháp'}
        </Button>
    );
    const actions = (exam: ExamDto) => {
        const edit = exam.isPublished ? 'Chỉnh sửa bản nháp' : 'Chỉnh sửa';
        return <div className="flex items-center gap-1">
            <Tooltip title="Xem chi tiết"><Button type="text" aria-label={'Xem ' + exam.title}
                icon={<EyeOutlined />} onClick={() => onView(exam.id)} /></Tooltip>
            <Tooltip title={edit}><Button type="text" aria-label={edit + ' ' + exam.title}
                icon={<EditOutlined />} onClick={() => onEdit(exam.id)} /></Tooltip>
            <Tooltip title="Xóa"><Button type="text" danger aria-label={'Xóa ' + exam.title}
                icon={<DeleteOutlined />} onClick={() => onDelete(exam)} loading={isDeleting(exam.id)} /></Tooltip>
        </div>;
    };
    if (compact) return [{
        key: 'exam',
        render: (_, exam) => <div className="grid min-w-0 grid-cols-1 gap-2 py-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                {skill(exam)} {exam.examType} · {duration(exam)} · {date(exam)}
            </div>
            {title(exam)}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-3">{status(exam)}{history(exam)}</div>
                {actions(exam)}
            </div>
        </div>,
    }];
    return [
        { title: 'Đề thi', key: 'title', render: (_, exam) => title(exam) },
        { title: 'Kỹ năng', key: 'skill', width: 124, render: (_, exam) =>
            <div className="flex flex-col items-start gap-1">{skill(exam)}<small className="text-slate-600">{exam.examType}</small></div> },
        { title: 'Thời lượng', key: 'duration', width: 125, render: (_, exam) => duration(exam) },
        { title: 'Trạng thái', key: 'status', width: 152, render: (_, exam) =>
            <div className="flex flex-col items-start gap-1">{status(exam)}{history(exam)}</div> },
        { title: 'Ngày tạo', key: 'created', width: 127, render: (_, exam) => date(exam) },
        { title: 'Thao tác', key: 'actions', width: 142, render: (_, exam) => actions(exam) },
    ];
};
