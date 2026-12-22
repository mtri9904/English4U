import { Alert, Button, Skeleton, Tag, Typography } from 'antd';
import { HistoryOutlined, ClockCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { AppDrawer } from '@/components/AppDrawer';
import type { ActivityLogDetail } from '../types/activityLog.types';
import { getSubsystemConfig, getActionConfig } from '../constants/activityLog.constants';

function formatJson(value: string) {
    try {
        return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
        return value;
    }
}

function readObject(raw?: string | null): Record<string, unknown> | null {
    if (!raw) return null;
    try {
        const value = JSON.parse(raw);
        return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

function ChangeComparison({ log }: { log: ActivityLogDetail }) {
    const before = readObject(log.oldValuesJson);
    const after = readObject(log.newValuesJson);
    const fields = before && after ? Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
        .filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key])) : [];
    const raw = <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[log.oldValuesJson, log.newValuesJson].map((value, i) =>
            <div key={i} className="min-w-0 rounded-xl border border-slate-200">
                <h4 className="bg-slate-50 px-4 py-2 font-semibold">{i ? 'Sau thay đổi' : 'Trước thay đổi'}</h4>
                <pre className="p-4 text-[13px] whitespace-pre-wrap">{value ? formatJson(value) : 'Không ghi nhận'}</pre>
            </div>)}
    </div>;
    if (!fields.length || !before || !after) return <>
        {log.changedProperties && <p className="mb-3 text-slate-600">{log.changedProperties}</p>}
        {raw}
    </>;
    return <>
        <div className="my-3 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
            {fields.map(key => <div key={key}>
                <h4 className="bg-slate-50 px-4 py-2 font-semibold">{key}</h4>
                <dl className="grid sm:grid-cols-2">
                    {[before, after].map((values, index) => <div key={index} className="min-w-0 p-4">
                        <dt className={'mb-1 text-[13px] font-semibold ' + (index ? 'text-emerald-700' : 'text-slate-600')}>
                            {index ? 'Sau thay đổi' : 'Trước thay đổi'}
                        </dt>
                        <dd className="whitespace-pre-wrap">{Object.prototype.hasOwnProperty.call(values, key)
                            ? JSON.stringify(values[key], null, 2) : 'Không có trường này'}</dd>
                    </div>)}
                </dl>
            </div>)}
        </div>
        <details><summary className="cursor-pointer font-semibold text-[#483b94]">Xem dữ liệu JSON</summary>{raw}</details>
    </>;
}

interface ActivityLogDetailDrawerProps {
    open: boolean;
    onClose: () => void;
    logDetail?: ActivityLogDetail | null;
    isLoading?: boolean;
    onRetry: () => void;
}

export function ActivityLogDetailDrawer({ open, onClose, logDetail: log, isLoading, onRetry }: ActivityLogDetailDrawerProps) {
    return <AppDrawer open={open} onClose={onClose} width={720} viewKey={log?.id}
        styles={{ header: { background: '#f2f0ff' } }}
        title={<span className="flex items-center gap-3 text-xl font-bold text-[#101f3d]">
            <span className="grid size-10 place-items-center rounded-xl bg-[#483b94] text-white"><HistoryOutlined /></span>
            Chi tiết hoạt động
        </span>}
        footer={<Button onClick={onClose}>Đóng</Button>}>
        {isLoading ? <Skeleton active /> : !log ? <Alert type="error" showIcon message="Không tải được chi tiết hoạt động."
            action={<Button onClick={onRetry}>Thử lại</Button>} /> :
            <article className="grid min-w-0 gap-6 text-[#101f3d] [overflow-wrap:anywhere]">
                <header>
                    <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
                        <Tag color="blue">{getActionConfig(log.action).label}</Tag>
                        {getSubsystemConfig(log.subsystem).label}
                        <span className="inline-flex items-center gap-2"><ClockCircleOutlined />{dayjs(log.createdAt).format('HH:mm:ss · DD/MM/YYYY')}</span>
                    </div>
                    <h2 className="text-xl font-bold">{log.targetName || log.action}</h2>
                    <p className="mt-2 whitespace-pre-wrap text-slate-700">{log.description}</p>
                </header>
                <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 [&_dt]:mb-1 [&_dt]:text-[13px] [&_dt]:text-slate-600">
                    <div><dt>Người thực hiện</dt><dd className="font-semibold">{log.userName || log.userRole || 'Không xác định'}</dd>
                        <dd>{log.userEmail}</dd></div>
                    <div><dt>Vai trò</dt><dd>{log.userRole || '—'}</dd></div>
                    <div><dt>Mã đối tượng</dt><dd>{log.targetId || '—'}</dd></div>
                    <div><dt>Địa chỉ IP</dt><dd>{log.ipAddress || 'Không ghi nhận'}</dd></div>
                </dl>
                <section>
                    <h3 className="mb-2 text-base font-bold">Dữ liệu thay đổi ({log.changesCount})</h3>
                    {log.oldValuesJson || log.newValuesJson ?
                        <ChangeComparison log={log} /> : <p className="text-slate-600">{log.changedProperties || 'Không có dữ liệu trước và sau cho hoạt động này.'}</p>}
                </section>
                <div className="border-t border-slate-200 pt-4 text-[13px] text-slate-600">
                    Mã bản ghi <Typography.Text copyable>{log.id}</Typography.Text>
                    {log.userAgent && <p className="mt-3">{log.userAgent}</p>}
                </div>
            </article>}
    </AppDrawer>;
}
