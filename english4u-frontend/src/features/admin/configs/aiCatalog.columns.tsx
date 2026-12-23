import type { ColumnsType } from 'antd/es/table';
import { Tag } from 'antd';
import type { GeminiModelDto, AiFeatureConfigDto } from '../types/aiSettings.types';
import { formatLimit } from '../utils/formatLimit';

export function createAiCatalogColumns(features: AiFeatureConfigDto[]): ColumnsType<GeminiModelDto> {
    const labels = new Map(features.map(f => [f.key, f.name]));
    return [
        {
            title: 'Model', key: 'model', width: '27%',
            render: (_, model) => <div className="[overflow-wrap:anywhere]">
                <strong>{model.displayName || model.id}</strong>
                <small className="mt-1 block text-[13px] text-slate-600">{model.id}</small>
                {model.category && <Tag className="mt-1">{model.category}</Tag>}
            </div>,
        },
        ...(['rpm', 'tpm', 'rpd'] as const).map(key => ({
            title: key.toUpperCase(), key, width: '12%',
            render: (_: unknown, model: GeminiModelDto) => <div className="tabular-nums">
                <span className="text-xs text-slate-600 @[900px]:hidden">{key.toUpperCase()}<br /></span>
                <strong>{formatLimit(model[key])}</strong>
            </div>,
        })),
        {
            title: 'Token tối đa', key: 'tokens', width: '14%',
            render: (_, model) => <div className="text-[13px] tabular-nums">
                Vào · {formatLimit(model.inputTokenLimit)}<br />Ra · {formatLimit(model.outputTokenLimit)}
            </div>,
        },
        {
            title: 'Tính năng sử dụng', key: 'features',
            render: (_, model) => {
                const primary = model.activeFeatures ?? [];
                const fallback = model.fallbackFeatures ?? [];
                if (!primary.length && !fallback.length) return <span className="text-slate-500">Chưa sử dụng</span>;
                return <div className="grid gap-1 text-[13px]">
                    {primary.map(key => <span key={key}><b className="text-blue-700">Chính</b> · {labels.get(key) ?? key}</span>)}
                    {fallback.map(key => <span key={key}><b className="text-slate-600">Dự phòng</b> · {labels.get(key) ?? key}</span>)}
                </div>;
            },
        },
    ];
}
