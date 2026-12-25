import { normalizeDisplayText } from './utils/markdown.utils';

export function CueCardText({ text }: { text: string }) {
    const content = normalizeDisplayText(text).replace(/(\S)[ \t]*•/g, '$1\n•');
    return (
        <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.7 }}>
            {content.split(/(\*\*[\s\S]+?\*\*|__[\s\S]+?__)/g).map((part, index) =>
                index % 2 ? <strong key={index}>{part.slice(2, -2)}</strong> : part)}
        </div>
    );
}
