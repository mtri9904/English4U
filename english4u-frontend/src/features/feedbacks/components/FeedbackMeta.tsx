import { BugOutlined, BulbOutlined, QuestionCircleOutlined, MessageOutlined, ClockCircleOutlined,
    SyncOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { FEEDBACK_STATUSES, FEEDBACK_TYPES } from '../constants/feedback.constants';
import type { FeedbackStatus, FeedbackType } from '../types/feedback.types';

const icons = { BUG: BugOutlined, IMPROVEMENT: BulbOutlined, QUESTION: QuestionCircleOutlined, OTHER: MessageOutlined };
const states = { RECEIVED: ClockCircleOutlined, IN_PROGRESS: SyncOutlined, RESOLVED: CheckCircleOutlined, REJECTED: CloseCircleOutlined };

export function FeedbackCategory({ type }: { type: FeedbackType }) {
    const Icon = icons[type] ?? MessageOutlined;
    return <span className="fb-category" data-type={type}><Icon />{FEEDBACK_TYPES[type]?.label ?? 'Khác'}</span>;
}

export function FeedbackState({ status }: { status: FeedbackStatus }) {
    const Icon = states[status] ?? ClockCircleOutlined;
    return <span className="fb-status" data-status={status}><Icon />{FEEDBACK_STATUSES[status]?.label ?? status}</span>;
}
