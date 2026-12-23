import React, { useState, useMemo } from 'react';
import { Alert, Tabs, message } from 'antd';
import { AppstoreOutlined, ThunderboltOutlined } from '@ant-design/icons';
import {
    AiSettingsHeader,
    AiFeaturesMappingTab,
    AiCatalogFilterBar,
    AiCatalogTable,
    type ModelSelectOption,
} from '../components/ai-settings';
import {
    useAiModelsCatalogQuery,
    useAiFeaturesConfigQuery,
    useUpdateAiFeaturesMutation,
} from '../hooks/useAiSettings';
import { aiSettingsService } from '../services/aiSettings.service';
import type {
    GeminiModelDto,
    AiFeatureConfigDto,
    AiFeatureUpdateItemDto,
} from '../types/aiSettings.types';

export const AiSettingsPage: React.FC = () => {
    const [page, setPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(10);
    const [searchText, setSearchText] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [onlyActiveFeatures, setOnlyActiveFeatures] = useState<boolean>(false);
    const [activeTab, setActiveTab] = useState('features');
    const [drafts, setDrafts] = useState<Record<string, { primary: string; fallbacks: string[] }>>({});

    // 1. Fetch live models & quotas with server-side pagination and filters
    const {
        data: catalogData, isError: catalogFailed,
        isLoading: isCatalogLoading,
        isRefetching: isCatalogRefetching,
        refetch: refetchCatalog,
    } = useAiModelsCatalogQuery({
        pageNumber: page,
        pageSize,
        search: searchText.trim() || undefined,
        category: selectedCategory !== 'all' ? selectedCategory : undefined,
        onlyInUse: onlyActiveFeatures || undefined,
    });

    // 2. Fetch features config
    const {
        data: configData, isError: configFailed,
        isLoading: isConfigLoading,
        refetch: refetchConfig,
    } = useAiFeaturesConfigQuery();

    // 3. Mutation to update configuration
    const updateMutation = useUpdateAiFeaturesMutation();

    const [refreshing, setRefreshing] = useState(false);
    const saved = useMemo(() => Object.fromEntries((configData?.features ?? []).map(f =>
        [f.key, { primary: f.primaryModel, fallbacks: f.fallbackModels }])), [configData]);
    const formValues = Object.fromEntries(Object.entries(saved).map(([key, value]) => [key, drafts[key] ?? value]));

    const models = useMemo<GeminiModelDto[]>(() => catalogData?.models ?? [], [catalogData?.models]);
    const allAvailableModels = useMemo<GeminiModelDto[]>(
        () => catalogData?.allModels ?? catalogData?.models ?? [],
        [catalogData?.allModels, catalogData?.models]
    );
    const features = useMemo<AiFeatureConfigDto[]>(() => configData?.features ?? [], [configData?.features]);

    // Helper map for quick model lookups
    const modelLookup = useMemo(() => {
        const map = new Map<string, GeminiModelDto>();
        allAvailableModels.forEach((m: GeminiModelDto) => map.set(m.id.toLowerCase(), m));
        return map;
    }, [allAvailableModels]);

    const categories = useMemo(() => {
        const set = new Set<string>();
        allAvailableModels.forEach((m: GeminiModelDto) => {
            if (m.category) set.add(m.category);
        });
        return Array.from(set).sort();
    }, [allAvailableModels]);

    const handlePrimaryChange = (featureKey: string, newPrimary: string) => {
        setDrafts((prev) => {
            const current = prev[featureKey] ?? saved[featureKey];
            const updatedFallbacks = current.fallbacks.filter((m) => m !== newPrimary);
            return {
                ...prev,
                [featureKey]: {
                    primary: newPrimary,
                    fallbacks: updatedFallbacks,
                },
            };
        });
    };

    const handleFallbacksChange = (featureKey: string, newFallbacks: string[]) => {
        setDrafts((prev) => {
            const current = prev[featureKey] ?? saved[featureKey];
            return {
                ...prev,
                [featureKey]: {
                    ...current,
                    fallbacks: newFallbacks,
                },
            };
        });
    };

    const handleSaveAll = () => {
        const updateItems: AiFeatureUpdateItemDto[] = Object.entries(formValues).map(
            ([key, val]) => ({
                key,
                primaryModel: val.primary,
                fallbackModels: val.fallbacks,
            })
        );

        updateMutation.mutate({ features: updateItems }, { onSuccess: () => setDrafts({}) });
    };

    const handleRefreshAll = async () => {
        setRefreshing(true);
        try {
            await Promise.all([
                aiSettingsService.getGeminiModels({ forceRefresh: true, pageNumber: page, pageSize })
                    .then(() => refetchCatalog({ throwOnError: true })),
                refetchConfig({ throwOnError: true }),
            ]);
            message.success('Đã làm mới dữ liệu AI.');
        } catch {
            message.error('Không thể làm mới dữ liệu AI.');
        } finally {
            setRefreshing(false);
        }
    };

    const modelSelectOptions = useMemo<ModelSelectOption[]>(() => allAvailableModels.map(model => ({
        value: model.id, label: model.id, displayName: model.displayName,
    })), [allAvailableModels]);

    const isGlobalLoading = isCatalogLoading || isConfigLoading;

    return (
        <div className="interaction-page">
            <AiSettingsHeader
                projectId={catalogData?.projectId}
                hasQuotaAccess={catalogData?.hasQuotaAccess}
                quotaMessage={catalogData?.quotaMessage}
                isRefreshing={refreshing || isGlobalLoading || isCatalogRefetching || updateMutation.isPending}
                primaryCount={configData && new Set(features.map(f => f.primaryModel).filter(Boolean)).size}
                fallbackCount={features.filter(f => f.fallbackModels.length).length}
                featureCount={configData?.features.length}
                onRefresh={handleRefreshAll}
            />

            {(catalogFailed || configFailed) && <Alert showIcon type="error" message={catalogFailed ? 'Không tải được danh sách model. Hãy thử làm mới.' : 'Không tải được cấu hình tính năng. Hãy thử làm mới.'} />}
            <section className="min-w-0 rounded-2xl border border-[#dfe7f2] bg-white px-4 pb-5 @[850px]:px-6">
                <Tabs
                    activeKey={activeTab}
                    onChange={setActiveTab}
                    items={[
                        {
                            key: 'features',
                            label: (
                                <span>
                                    <AppstoreOutlined /> Tính năng ({features.length})
                                </span>
                            ),
                            children: (
                                <AiFeaturesMappingTab
                                    features={features}
                                    formValues={formValues}
                                    modelLookup={modelLookup}
                                    modelSelectOptions={modelSelectOptions}
                                    isLoading={isGlobalLoading}
                                    isSaving={updateMutation.isPending}
                                    onPrimaryChange={handlePrimaryChange}
                                    onFallbacksChange={handleFallbacksChange}
                                    onReset={() => setDrafts({})}
                                    onSaveAll={handleSaveAll}
                                />
                            ),
                        },
                        {
                            key: 'catalog',
                            label: (
                                <span>
                                    <ThunderboltOutlined /> Hạn mức model
                                </span>
                            ),
                            children: (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                    <AiCatalogFilterBar
                                        searchText={searchText}
                                        selectedCategory={selectedCategory}
                                        onlyActiveFeatures={onlyActiveFeatures}
                                        categories={categories}
                                        totalItems={catalogData?.totalItems ?? 0}
                                        onSearchChange={(val) => {
                                            setSearchText(val);
                                            setPage(1);
                                        }}
                                        onCategoryChange={(val) => {
                                            setSelectedCategory(val);
                                            setPage(1);
                                        }}
                                        onOnlyActiveChange={(val) => {
                                            setOnlyActiveFeatures(val);
                                            setPage(1);
                                        }}
                                    />

                                    {!catalogFailed && <AiCatalogTable
                                        models={models}
                                        features={features}
                                        isLoading={isCatalogLoading || isCatalogRefetching}
                                        page={page}
                                        pageSize={pageSize}
                                        totalItems={catalogData?.totalItems ?? 0}
                                        onPageChange={(p, ps) => {
                                            setPage(p);
                                            setPageSize(ps);
                                        }}
                                    />}
                                </div>
                            ),
                        },
                    ]}
                />
            </section>
        </div>
    );
};
