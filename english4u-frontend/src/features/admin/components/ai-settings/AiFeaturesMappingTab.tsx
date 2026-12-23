import React, { useState } from 'react';
import { Button, Empty, Input, Select, Skeleton } from 'antd';
import { SearchOutlined, SaveOutlined, UndoOutlined } from '@ant-design/icons';
import { AiFeatureCard, type ModelSelectOption } from './AiFeatureCard';
import { FEATURE_GROUPS, getFeatureMeta, getFeatureIcon } from '../../constants/aiSettings.constants';
import type { AiFeatureConfigDto, GeminiModelDto } from '../../types/aiSettings.types';

export interface AiFeaturesMappingTabProps {
    features: AiFeatureConfigDto[];
    formValues: Record<string, { primary: string; fallbacks: string[] }>;
    modelLookup: Map<string, GeminiModelDto>;
    modelSelectOptions: ModelSelectOption[];
    isLoading: boolean;
    isSaving: boolean;
    onPrimaryChange: (featureKey: string, newPrimary: string) => void;
    onFallbacksChange: (featureKey: string, newFallbacks: string[]) => void;
    onReset: () => void;
    onSaveAll: () => void;
}

export const AiFeaturesMappingTab: React.FC<AiFeaturesMappingTabProps> = ({
    features,
    formValues,
    modelLookup,
    modelSelectOptions,
    isLoading,
    isSaving,
    onPrimaryChange,
    onFallbacksChange,
    onReset,
    onSaveAll,
}) => {
    const [selectedGroup, setSelectedGroup] = useState<string>('all');
    const [featureSearch, setFeatureSearch] = useState<string>('');

    const [selected, setSelected] = useState('');
    const dirty = new Set(features.filter(f => {
        const draft = formValues[f.key];
        return draft && (draft.primary !== f.primaryModel || JSON.stringify(draft.fallbacks) !== JSON.stringify(f.fallbackModels));
    }).map(f => f.key));
    const groups = [...FEATURE_GROUPS, { id: 'other', title: 'Tính năng khác' }]
        .filter(group => features.some(f => getFeatureMeta(f.key).groupId === group.id));
    const filtered = features.filter(f => {
        const meta = getFeatureMeta(f.key);
        const draft = formValues[f.key];
        return (selectedGroup === 'all' || selectedGroup === meta.groupId) &&
            [f.name, f.key, f.description, meta.tag, draft?.primary, ...(draft?.fallbacks ?? [])]
                .join(' ').toLowerCase().includes(featureSearch.trim().toLowerCase());
    });
    const active = filtered.find(f => f.key === selected) ?? filtered[0];
    if (isLoading) return <Skeleton active paragraph={{ rows: 7 }} />;
    if (!features.length) return <Empty description="Chưa có cấu hình tính năng" />;
    return <>
        <div className="flex flex-wrap items-center gap-3 pb-4">
            <Input allowClear prefix={<SearchOutlined />} value={featureSearch} onChange={e => setFeatureSearch(e.target.value)}
                aria-label="Tìm tính năng hoặc model" placeholder="Tìm tính năng hoặc model" style={{ flex: '1 1 230px' }} size="large" />
            <Select aria-label="Nhóm tính năng" size="large" style={{ flex: '1 1 220px', minWidth: 0 }} value={selectedGroup}
                options={[{ label: 'Tất cả nhóm', value: 'all' }, ...groups.map(g => ({ value: g.id, label: g.title }))]} onChange={setSelectedGroup} />
            <div className="flex flex-wrap items-center gap-2">
                {!!dirty.size && <span role="status" className="w-full text-[13px] text-amber-800 @[670px]:w-auto">{dirty.size} thay đổi</span>}
                <Button size="large" icon={<UndoOutlined />} disabled={!dirty.size || isSaving} onClick={onReset}>Hoàn tác</Button>
                <Button size="large" type="primary" icon={<SaveOutlined />} loading={isSaving} disabled={!dirty.size} onClick={onSaveAll}>Lưu cấu hình</Button>
            </div>
        </div>
        {active ? <div className="grid gap-5 border-t border-slate-200 pt-5 @[820px]:grid-cols-[minmax(260px,32%)_minmax(0,1fr)]">
            <div className="min-w-0 @[820px]:hidden">
                <Select aria-label="Tính năng đang chỉnh" size="large" style={{ width: '100%' }} value={active.key} onChange={setSelected}
                    options={filtered.map(f => ({ value: f.key, label: f.name + (dirty.has(f.key) ? ' (chưa lưu)' : '') }))} />
            </div>
            <nav aria-label="Chọn tính năng" className="hidden max-h-[620px] overflow-y-auto border-r border-slate-200 pr-3 @[820px]:block">
                {filtered.map(f => <button key={f.key} type="button" aria-pressed={active.key === f.key} onClick={() => setSelected(f.key)}
                    className="mb-1 flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-3 text-left hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
                    <span className="mt-0.5 text-lg">{getFeatureIcon(f.key)}</span>
                    <span className="[overflow-wrap:anywhere]"><strong>{f.name}</strong>
                        <span className="mt-1 block text-[13px] text-slate-600">{formValues[f.key]?.primary || f.primaryModel}</span>
                        {dirty.has(f.key) && <span className="text-xs font-semibold text-amber-800">Chưa lưu</span>}
                    </span>
                </button>)}
            </nav>
            <AiFeatureCard key={active.key} disabled={isSaving} feature={active} modelLookup={modelLookup} modelSelectOptions={modelSelectOptions}
                primaryModel={formValues[active.key]?.primary ?? active.primaryModel} fallbackModels={formValues[active.key]?.fallbacks ?? active.fallbackModels}
                onPrimaryChange={id => onPrimaryChange(active.key, id)} onFallbacksChange={ids => onFallbacksChange(active.key, ids)} />
        </div> : <Empty description="Không tìm thấy tính năng phù hợp" />}
    </>;
};
