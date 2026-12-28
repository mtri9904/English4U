import { ArrowRightOutlined, ClockCircleOutlined, ReadOutlined } from '@ant-design/icons';
import { Modal } from 'antd';
import type { ListeningAttemptMode } from '../utils/listeningSession.utils';

interface ListeningAttemptModeModalProps {
    speaking?: boolean;
    open: boolean;
    loading?: boolean;
    onCancel: () => void;
    onSelectMode: (mode: ListeningAttemptMode) => void;
}

export const ListeningAttemptModeModal = ({
    open,
    speaking = false,
    loading = false,
    onCancel,
    onSelectMode,
}: ListeningAttemptModeModalProps) => (
    <Modal
        open={open}
        onCancel={onCancel}
        footer={null}
        centered
        width={620}
        title={speaking ? 'Chọn cách làm bài Speaking' : 'Chọn cách làm bài Listening'}
    >
        <div className="mt-5 grid gap-3">
            {(['mock', 'practice'] as const).map(mode => {
                const mock = mode === 'mock';
                const Icon = mock ? ClockCircleOutlined : ReadOutlined;
                const description = speaking
                    ? mock ? 'Nghe James hỏi và trả lời bằng micro. Câu hỏi được ẩn, riêng Part 2 vẫn hiện thẻ chủ đề.'
                        : 'Đọc câu hỏi, nghe lại và ghi âm lại trước khi chuyển câu.'
                    : mock ? 'Bài nghe tự phát sau khoảng 10 giây và chạy đến hết. Bạn không thể tạm dừng hay tua.'
                        : 'Chủ động phát, tạm dừng và tua lại những đoạn bạn muốn nghe kỹ hơn.';
                return (
                    <button key={mode} type="button" disabled={loading} onClick={() => onSelectMode(mode)}
                        className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-[#dbe4f0] p-4 text-left transition-colors hover:border-blue-400 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-wait">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-xl text-blue-700 group-hover:bg-white"><Icon /></span>
                        <span className="flex-1">
                            <strong className="block text-base text-[#101f3d]">{mock ? 'Thi thử' : 'Luyện tập'}</strong>
                            <span className="mt-1 block leading-relaxed text-slate-600">{description}</span>
                        </span>
                        <ArrowRightOutlined className="mt-1 text-blue-700" />
                    </button>
                );
            })}
        </div>
    </Modal>
);
