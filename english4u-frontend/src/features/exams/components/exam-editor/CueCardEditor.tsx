import { useRef } from 'react';
import { Button, Flex, Input } from 'antd';
import { BoldOutlined } from '@ant-design/icons';

export function CueCardEditor({ value, onChange }: { value: string; onChange: (text: string) => void }) {
    const field = useRef<React.ComponentRef<typeof Input.TextArea>>(null);
    function toggleBold() {
        const input = field.current?.resizableTextArea?.textArea;
        if (!input) return;
        const { selectionStart: start, selectionEnd: end } = input;
        const selected = value.slice(start, end);
        const wrapped = selected.length >= 4 && selected.startsWith('**') && selected.endsWith('**');
        const inside = start >= 2 && value.slice(start - 2, start) === '**' && value.slice(end, end + 2) === '**';
        const text = wrapped ? selected.slice(2, -2) : selected;
        const remove = wrapped || inside;
        const from = inside && !wrapped ? start - 2 : start;
        const to = inside && !wrapped ? end + 2 : end;
        onChange(value.slice(0, from) + (remove ? text : '**' + text + '**') + value.slice(to));
        const cursor = from + (remove ? 0 : 2);
        requestAnimationFrame(() => {
            input.focus();
            input.setSelectionRange(cursor, cursor + text.length);
        });
    }
    return (
        <Flex vertical gap={8} style={{ marginTop: 12 }}>
            <Flex align="center" justify="space-between" gap={10} wrap>
                <strong>Cue Card Points</strong>
                <Button style={{ marginLeft: 'auto' }} icon={<BoldOutlined />} onMouseDown={e => e.preventDefault()} onClick={toggleBold}>
                    In đậm
                </Button>
            </Flex>
            <Input.TextArea ref={field} value={value} aria-label="Cue Card Points"
                autoSize={{ minRows: 5, maxRows: 14 }} placeholder="Nhập các ý gợi ý cho Part 2"
                onChange={e => onChange(e.target.value)}
                onKeyDown={e => {
                    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                        e.preventDefault();
                        toggleBold();
                    }
                }} />
        </Flex>
    );
}
