import { Alert, Badge } from 'antd';
import { ApiOutlined, ClusterOutlined, DeploymentUnitOutlined, SafetyCertificateOutlined } from '@ant-design/icons';
import { AdminBanner } from '@/components/AdminRecords';

interface Props {
    projectId?: string;
    hasQuotaAccess?: boolean;
    quotaMessage?: string | null;
    isRefreshing: boolean;
    onRefresh: () => void;
    primaryCount?: number;
    fallbackCount?: number;
    featureCount?: number;
}

export function AiSettingsHeader(props: Props) {
    const metrics = [
        { label: 'Dự án Google', value: props.projectId, icon: <ClusterOutlined /> },
        { label: 'Model chính đang dùng', value: props.primaryCount, icon: <DeploymentUnitOutlined /> },
        { label: 'Tính năng có dự phòng', value: props.featureCount == null ? null : props.fallbackCount + '/' + props.featureCount, icon: <SafetyCertificateOutlined /> },
        { label: 'Truy cập hạn mức', icon: <ApiOutlined />, value: props.hasQuotaAccess == null ? null :
            <Badge status={props.hasQuotaAccess ? 'success' : 'warning'} text={props.hasQuotaAccess ? 'Đã kết nối' : 'Chưa kết nối'} /> },
    ];
    return <section className="overflow-hidden rounded-2xl border border-[#dfe7f2] bg-white">
        <AdminBanner variant="ai" heading="Cấu hình AI và hạn mức" description="Chọn model cho từng tính năng và kiểm tra hạn mức Google."
            refreshing={props.isRefreshing} onRefresh={props.onRefresh} />
        <dl className="grid grid-cols-2 gap-px bg-[#e6edf6] @[860px]:grid-cols-4">
            {metrics.map(({ label, value, icon }) => <div key={label} className="bg-white p-4 @[960px]:px-6">
                <dt className="flex items-center gap-2 text-[13px] text-slate-600 [&_.anticon]:text-blue-700">{icon}{label}</dt>
                <dd className="mt-1 text-base font-bold tabular-nums [overflow-wrap:anywhere]">{value ?? '—'}</dd>
            </div>)}
        </dl>
        {props.hasQuotaAccess === false && <Alert type="warning" showIcon message={props.quotaMessage || 'Chưa lấy được hạn mức từ Google.'} />}
    </section>;
}
