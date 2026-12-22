export interface SubsystemConfig {
    key: string;
    label: string;
    color: string;
    bg: string;
    border: string;
}

export const SUBSYSTEM_CONFIGS: Record<string, SubsystemConfig> = {
    'Đề thi': {
        key: 'Đề thi',
        label: 'Đề thi',
        color: '#2563eb',
        bg: '#eff6ff',
        border: '#bfdbfe',
    },
    'Bài làm thi': {
        key: 'Bài làm thi',
        label: 'Bài làm thi',
        color: '#ea580c',
        bg: '#fff7ed',
        border: '#fed7aa',
    },
    'Người dùng': {
        key: 'Người dùng',
        label: 'Người dùng & Học viên',
        color: '#7c3aed',
        bg: '#f5f3ff',
        border: '#ddd6fe',
    },
    'Thông báo': {
        key: 'Thông báo',
        label: 'Thông báo',
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fde68a',
    },
    'Phản hồi': {
        key: 'Phản hồi',
        label: 'Phản hồi & Báo lỗi',
        color: '#db2777',
        bg: '#fdf2f8',
        border: '#fbcfe8',
    },
    'Flashcard': {
        key: 'Flashcard',
        label: 'Flashcard Từ vựng',
        color: '#059669',
        bg: '#ecfdf5',
        border: '#a7f3d0',
    },
    'Chép chính tả': {
        key: 'Chép chính tả',
        label: 'Chép chính tả',
        color: '#0891b2',
        bg: '#ecfeff',
        border: '#a5f3fc',
    },
    'Cấu hình AI': {
        key: 'Cấu hình AI',
        label: 'Cấu hình AI & Quota',
        color: '#4f46e5',
        bg: '#eef2ff',
        border: '#c7d2fe',
    },
    'Tin tức': {
        key: 'Tin tức',
        label: 'Tin tức The Guardian',
        color: '#0284c7',
        bg: '#f0f9ff',
        border: '#bae6fd',
    },
    'Hệ thống': {
        key: 'Hệ thống',
        label: 'Tác vụ Hệ thống',
        color: '#334155',
        bg: '#f8fafc',
        border: '#e2e8f0',
    },
};

export interface ActionConfig {
    key: string;
    label: string;
    color: string;
    bg: string;
    border: string;
}

export const ACTION_CONFIGS: Record<string, ActionConfig> = {
    'Đăng nhập': { key: 'Đăng nhập', label: 'Đăng nhập', color: '#1756c9', bg: '#eff6ff', border: '#bfdbfe' },
    'Đăng ký': { key: 'Đăng ký', label: 'Đăng ký', color: '#087969', bg: '#ecfdf5', border: '#a7f3d0' },
    'Tạo mới': {
        key: 'Tạo mới',
        label: 'Tạo mới',
        color: '#16a34a',
        bg: '#f0fdf4',
        border: '#bbf7d0',
    },
    'Cập nhật': {
        key: 'Cập nhật',
        label: 'Cập nhật',
        color: '#2563eb',
        bg: '#eff6ff',
        border: '#bfdbfe',
    },
    'Xóa': {
        key: 'Xóa',
        label: 'Xóa',
        color: '#dc2626',
        bg: '#fef2f2',
        border: '#fecaca',
    },
    'Xuất bản': {
        key: 'Xuất bản',
        label: 'Xuất bản',
        color: '#7c3aed',
        bg: '#f5f3ff',
        border: '#ddd6fe',
    },
    'Hạ xuất bản': {
        key: 'Hạ xuất bản',
        label: 'Hạ xuất bản',
        color: '#d97706',
        bg: '#fffbeb',
        border: '#fde68a',
    },
    'Bắt đầu làm bài': {
        key: 'Bắt đầu làm bài',
        label: 'Bắt đầu làm bài',
        color: '#0284c7',
        bg: '#f0f9ff',
        border: '#bae6fd',
    },
    'Nộp bài': {
        key: 'Nộp bài',
        label: 'Nộp bài',
        color: '#ea580c',
        bg: '#fff7ed',
        border: '#fed7aa',
    },
    'Gửi phản hồi': {
        key: 'Gửi phản hồi',
        label: 'Gửi phản hồi',
        color: '#db2777',
        bg: '#fdf2f8',
        border: '#fbcfe8',
    },
    'AI Chấm bài': {
        key: 'AI Chấm bài',
        label: 'AI Chấm bài',
        color: '#4338ca',
        bg: '#eef2ff',
        border: '#c7d2fe',
    },
    'Phát sóng': {
        key: 'Phát sóng',
        label: 'Phát sóng',
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fde68a',
    },
    'Đồng bộ': {
        key: 'Đồng bộ',
        label: 'Đồng bộ',
        color: '#0891b2',
        bg: '#ecfeff',
        border: '#a5f3fc',
    },
};

export const getSubsystemConfig = (subsystem: string): SubsystemConfig => {
    if (SUBSYSTEM_CONFIGS[subsystem]) {
        return SUBSYSTEM_CONFIGS[subsystem];
    }
    const lower = subsystem.toLowerCase();
    if (lower.includes('đề thi') || lower.includes('exam')) return SUBSYSTEM_CONFIGS['Đề thi'];
    if (lower.includes('bài làm') || lower.includes('session') || lower.includes('attempt')) return SUBSYSTEM_CONFIGS['Bài làm thi'];
    if (lower.includes('người dùng') || lower.includes('học viên') || lower.includes('user')) return SUBSYSTEM_CONFIGS['Người dùng'];
    if (lower.includes('thông báo') || lower.includes('notification')) return SUBSYSTEM_CONFIGS['Thông báo'];
    if (lower.includes('phản hồi') || lower.includes('báo lỗi') || lower.includes('feedback')) return SUBSYSTEM_CONFIGS['Phản hồi'];
    if (lower.includes('flashcard')) return SUBSYSTEM_CONFIGS['Flashcard'];
    if (lower.includes('chép') || lower.includes('dictation')) return SUBSYSTEM_CONFIGS['Chép chính tả'];
    if (lower.includes('ai')) return SUBSYSTEM_CONFIGS['Cấu hình AI'];
    if (lower.includes('tin tức') || lower.includes('news') || lower.includes('guardian')) return SUBSYSTEM_CONFIGS['Tin tức'];

    return {
        key: subsystem,
        label: subsystem,
        color: '#334155',
        bg: '#f8fafc',
        border: '#e2e8f0',
    };
};

export const getActionConfig = (action: string): ActionConfig => {
    if (ACTION_CONFIGS[action]) {
        return ACTION_CONFIGS[action];
    }
    const lower = action.toLowerCase();
    if (lower.includes('tạo') || lower.includes('create')) return ACTION_CONFIGS['Tạo mới'];
    if (lower.includes('cập nhật') || lower.includes('update') || lower.includes('edit')) return ACTION_CONFIGS['Cập nhật'];
    if (lower.includes('xóa') || lower.includes('delete') || lower.includes('remove')) return ACTION_CONFIGS['Xóa'];
    if (lower.includes('hạ xuất bản') || lower.includes('unpublish')) return ACTION_CONFIGS['Hạ xuất bản'];
    if (lower.includes('xuất bản') || lower.includes('publish')) return ACTION_CONFIGS['Xuất bản'];
    if (lower.includes('nộp') || lower.includes('submit')) return ACTION_CONFIGS['Nộp bài'];
    if (lower.includes('bắt đầu') || lower.includes('start')) return ACTION_CONFIGS['Bắt đầu làm bài'];
    if (lower.includes('phát sóng') || lower.includes('broadcast')) return ACTION_CONFIGS['Phát sóng'];
    if (lower.includes('phản hồi')) return ACTION_CONFIGS['Gửi phản hồi'];
    if (lower.includes('chấm') || lower.includes('score')) return ACTION_CONFIGS['AI Chấm bài'];
    if (lower.includes('đồng bộ') || lower.includes('sync')) return ACTION_CONFIGS['Đồng bộ'];
    if (lower.includes('ký') || lower.includes('register')) return ACTION_CONFIGS['Đăng ký'];
    if (lower.includes('nhập') || lower.includes('login')) return ACTION_CONFIGS['Đăng nhập'];

    return {
        key: action,
        label: action,
        color: '#475569',
        bg: '#f1f5f9',
        border: '#cbd5e1',
    };
};
