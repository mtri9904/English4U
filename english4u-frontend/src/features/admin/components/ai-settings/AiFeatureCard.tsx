import { formatLimit } from '../../utils/formatLimit';
import React from 'react';
import { Reorder, useReducedMotion } from 'framer-motion';
import { Button, Select, Tag } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, CloseOutlined, HolderOutlined } from '@ant-design/icons';
import { getFeatureMeta, getFeatureIcon } from '../../constants/aiSettings.constants';
import type { AiFeatureConfigDto, GeminiModelDto } from '../../types/aiSettings.types';

const reviewStatuses: Record<string, string> = {
    ok: 'Hợp lệ',
    timeout: 'Hết thời gian chờ',
    invalid: 'Sai dữ liệu',
    error: 'Lỗi yêu cầu',
};

export interface ModelSelectOption {
    value: string;
    label: string;
    displayName: string;
}

export interface AiFeatureCardProps {
    disabled: boolean;
    feature: AiFeatureConfigDto;
    primaryModel: string;
    fallbackModels: string[];
    modelLookup: Map<string, GeminiModelDto>;
    modelSelectOptions: ModelSelectOption[];
    onPrimaryChange: (newPrimary: string) => void;
    onFallbacksChange: (newFallbacks: string[]) => void;
}

export const AiFeatureCard: React.FC<AiFeatureCardProps> = ({
    disabled, feature,
    primaryModel,
    fallbackModels,
    modelLookup,
    modelSelectOptions,
    onPrimaryChange,
    onFallbacksChange,
}) => {
    const reducedMotion = useReducedMotion();
    const meta = getFeatureMeta(feature.key);
    const activeModelMeta = modelLookup.get(primaryModel.toLowerCase());

    const choices = feature.key === 'james_conversation'
        ? modelSelectOptions.filter(({ value }) => {
            const model = modelLookup.get(value.toLowerCase());
            return model?.supportedGenerationMethods?.includes('bidiGenerateContent')
                && /^gemini-.*(live|native-audio)/.test(value) && !/translate|transcribe/.test(value);
        })
        : modelSelectOptions;

    const picker = {
        showSearch: true,
        disabled,
        style: { width: '100%' },
        filterOption: (input: string, option?: ModelSelectOption) =>
            [option?.value, option?.displayName].join(' ').toLowerCase().includes(input.trim().toLowerCase()),
        notFoundContent: 'Không tìm thấy model',
        optionRender: ({ data }: { data: ModelSelectOption }) => {
            const model = modelLookup.get(data.value.toLowerCase());
            return <div className="whitespace-normal [overflow-wrap:anywhere]">
                <strong>{data.displayName}</strong>
                <div className="text-[13px] text-slate-600">{data.value} · {formatLimit(model?.rpm)} RPM · {formatLimit(model?.tpm)} TPM</div>
            </div>;
        },
        virtual: false,
    };
    const move = (index: number, offset: number) => {
        const next = [...fallbackModels];
        next.splice(index + offset, 0, ...next.splice(index, 1));
        onFallbacksChange(next);
    };
    return <article className="min-w-0 [overflow-wrap:anywhere]">
        <header className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-xl text-blue-700">{getFeatureIcon(feature.key)}</span>
            <div><h2 className="text-xl font-bold tracking-tight">{feature.name}</h2>
                <p className="mt-1 text-slate-600">{feature.description}</p></div>
        </header>
        <section className="my-5 border-y border-slate-200 py-5">
            <label htmlFor="primary-model" className="mb-2 block font-bold">Model chính</label>
            <Select<string, ModelSelectOption> {...picker} id="primary-model" size="large" value={primaryModel || undefined}
                placeholder="Chọn model chính" options={choices} onChange={onPrimaryChange} />
            {activeModelMeta ? <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#f3f7fe] p-3">
                {(['rpm','tpm','rpd'] as const).map(key => <div key={key}>
                    <dt className="text-xs font-medium text-slate-600">{key.toUpperCase()}</dt>
                    <dd className="mt-1 text-base font-bold tabular-nums">{formatLimit(activeModelMeta[key])}</dd>
                </div>)}
            </dl> : primaryModel && <p className="mt-2 text-amber-800">Model này chưa có trong danh mục hiện tại.</p>}
            {feature.key === 'james_conversation' && activeModelMeta &&
                [activeModelMeta.rpm, activeModelMeta.tpm, activeModelMeta.rpd].some(limit => limit == null) &&
                <p className="mt-2 text-[13px] text-slate-600">Dấu — cho biết chưa có dữ liệu hạn mức cho chỉ số này.</p>}
            {activeModelMeta && <p className="mt-2 text-[13px] text-slate-600">
                {activeModelMeta.category && activeModelMeta.category + ' · '}Token đầu vào {formatLimit(activeModelMeta.inputTokenLimit)} · Đầu ra {formatLimit(activeModelMeta.outputTokenLimit)}
            </p>}
            <p className="mt-2 text-[13px] text-slate-600">{meta.recommended}</p>
        </section>
        <h3 className="font-bold">Thứ tự dự phòng</h3>
        <p className="mb-3 mt-1 text-slate-600">Kéo từng dòng để đổi thứ tự. Hệ thống thử lần lượt từ trên xuống.</p>
        <Reorder.Group as="ol" axis="y" values={fallbackModels} onReorder={onFallbacksChange}
            aria-label="Thứ tự model dự phòng" className="divide-y divide-slate-100">
            {fallbackModels.map((model, index) => <Reorder.Item key={model} value={model}
                dragListener={!disabled && fallbackModels.length > 1}
                dragMomentum={false}
                layout="position"
                transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 42 }}
                whileDrag={{ backgroundColor: '#eff6ff', borderRadius: 8 }}
                className="relative flex items-center gap-1 bg-white hover:bg-slate-50 sm:gap-2">
                <div className={`flex min-w-0 flex-1 select-none items-center gap-1 py-3 sm:gap-2 ${disabled || fallbackModels.length < 2 ? '' : 'touch-none cursor-grab active:cursor-grabbing'}`}>
                    <HolderOutlined aria-hidden className="text-base text-slate-500" />
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">{index + 1}</span>
                    <span className="min-w-0 flex-1 font-medium">{model}</span>
                </div>
                <div className="flex shrink-0" onPointerDown={event => event.stopPropagation()}>
                    <Button type="text" aria-label={'Đưa lên ' + model} disabled={disabled || !index} icon={<ArrowUpOutlined />} onClick={() => move(index, -1)} />
                    <Button type="text" aria-label={'Đưa xuống ' + model} disabled={disabled || index === fallbackModels.length - 1} icon={<ArrowDownOutlined />} onClick={() => move(index, 1)} />
                    <Button type="text" danger aria-label={'Bỏ ' + model} disabled={disabled} icon={<CloseOutlined />}
                        onClick={() => onFallbacksChange(fallbackModels.filter(id => id !== model))} />
                </div>
            </Reorder.Item>)}
        </Reorder.Group>
        <Select<string, ModelSelectOption> {...picker} aria-label="Thêm model dự phòng" value={undefined}
            placeholder="Thêm model dự phòng" options={choices.filter(o => o.value !== primaryModel && !fallbackModels.includes(o.value))}
            onChange={id => onFallbacksChange([...fallbackModels, id])} />
        {feature.reviewUsageToday && <section className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="mb-2 font-bold">Lượt rà soát hôm nay</h3>
            {!feature.reviewUsageToday.length && <p>Chưa có lượt gọi nào hoàn tất.</p>}
            {feature.reviewUsageToday.map(row => <div key={row.model} className="py-2">
                <strong>{row.model}</strong>
                <div>{row.succeeded}/{row.attempts} lượt hợp lệ · Gần nhất <Tag color={row.lastStatus === 'ok' ? 'success' : 'error'}>
                    {reviewStatuses[row.lastStatus] ?? row.lastStatus}</Tag></div>
            </div>)}
        </section>}
    </article>;
};
