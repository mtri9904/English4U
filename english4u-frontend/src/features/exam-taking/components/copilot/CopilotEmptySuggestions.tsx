import { AimOutlined, ArrowUpOutlined, BarChartOutlined, FormOutlined } from '@ant-design/icons';
import './copilot-welcome.css';

interface CopilotEmptySuggestionsProps {
    skillType?: string | null;
    onSendMessage: (suggestion: string) => void;
}

const topics = {
    READING: ['Reading', 'Dạng câu hỏi nào mình hay làm sai?', 'Làm sao tìm dẫn chứng trong bài nhanh hơn?'],
    LISTENING: ['Listening', 'Mình bỏ sót thông tin ở phần nghe nào?', 'Làm sao nhận ra từ khóa và loại đáp án nhiễu?'],
    WRITING: ['Writing', 'Bố cục và cách dùng từ của mình thế nào?', 'Mình nên sửa gì trước để tăng điểm Writing?'],
    SPEAKING: ['Speaking', 'Mình diễn đạt chưa rõ ở câu trả lời nào?', 'Làm sao để câu trả lời của mình tự nhiên hơn?'],
    DEFAULT: ['', 'Phần nào mình cần chú ý nhất?', 'Mình nên luyện gì trước để cải thiện điểm?'],
};

export function CopilotEmptySuggestions({ skillType, onSendMessage }: CopilotEmptySuggestionsProps) {
    const skill = skillType?.trim().toUpperCase();
    const [name, analysis, advice] = topics[skill as keyof typeof topics] ?? topics.DEFAULT;
    const suggestions = [
        { icon: FormOutlined, label: 'Giải thích lỗi sai', question: 'Mình sai ở đâu và vì sao? Hãy lấy ví dụ từ bài này.' },
        { icon: BarChartOutlined, label: 'Phân tích bài làm', question: analysis },
        { icon: AimOutlined, label: 'Gợi ý cách cải thiện', question: advice },
    ];

    return (
        <section className="copilot-welcome">
            <div className="copilot-intro">
                <h3>Cùng xem lại<br />bài <span>{name || 'làm'}</span> nhé!</h3>
                <img src="/images/review-notes.svg" alt="" />
            </div>
            <p>Chọn một câu để hỏi ngay hoặc viết câu hỏi bên dưới.</p>
            <div className="copilot-questions">
                {suggestions.map(({ icon: Icon, label, question }) => (
                    <button key={label} type="button" onClick={() => onSendMessage(question)}>
                        <Icon />
                        <span><strong>{label}</strong>{question}</span>
                        <ArrowUpOutlined rotate={45} />
                    </button>
                ))}
            </div>
        </section>
    );
}
