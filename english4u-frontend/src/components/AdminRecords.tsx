import type { ReactNode } from 'react';
import { Alert, Button, Input, Select, Skeleton, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { ClearOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { createTablePagination } from './AppPagination';
import { AppDrawer } from './AppDrawer';
import '@/layouts/admin-interactions.css';

interface RecordsProps<T extends object> {
    heading: string;
    description: string;
    metrics: { label: string; value?: string | number | null; icon: ReactNode }[];
    search: string;
    placeholder: string;
    status: string;
    options: { label: string; value: string }[];
    onSearch: (value: string) => void;
    onStatus: (value: string) => void;
    onReset: () => void;
    onRefresh: () => void;
    loading: boolean;
    refreshing: boolean;
    failed: boolean;
    statsFailed: boolean;
    rows: T[];
    columns: ColumnsType<T>;
    rowKey: 'id' | 'sessionId';
    entity: string;
    page: number;
    pageSize: number;
    total: number;
    onPage: (page: number, pageSize: number) => void;
}

const themes = {
    leaderboard: { image: 'admin-leaderboard', color: '#263575' },
    ai: { image: 'admin-ai', color: '#193566' },
    notifications: { image: 'admin-notifications', color: '#104668' },
    feedback: { image: 'admin-feedback', color: '#71304d' },
    students: { image: 'admin-records', color: '#123775' },
    attempts: { image: 'admin-attempts', color: '#075566' },
    activity: { image: 'admin-activity', color: '#332e70' },
};

type SummaryProps = Pick<RecordsProps<object>, 'heading' | 'description' | 'metrics' | 'onRefresh' | 'refreshing' | 'statsFailed'>;

export function AdminBanner(props: Pick<SummaryProps, 'heading' | 'description' | 'onRefresh' | 'refreshing'> & { variant: keyof typeof themes }) {
    const { refreshing, onRefresh } = props;
    const theme = themes[props.variant];
    return (
        <header className="flex items-center justify-between gap-4 @max-[580px]:bg-none! bg-right bg-no-repeat px-5 py-5 text-white @[700px]:px-7 @[700px]:py-6"
            style={{ backgroundImage: 'url(/images/' + theme.image + '.svg)',
                backgroundColor: theme.color, backgroundSize: 'auto 100%' }}>
            <div className="@[800px]:max-w-[calc(100%-360px)]">
                <h1 className="text-2xl font-bold tracking-tight @[700px]:text-[30px]">{props.heading}</h1>
                <p className="mt-1 hidden text-[14px] text-blue-100 @[800px]:block">{props.description}</p>
            </div>
            <Button aria-label="Làm mới" icon={<ReloadOutlined />} loading={refreshing} onClick={onRefresh} size="large">
                <span className="hidden @[800px]:inline">Làm mới</span>
            </Button>
        </header>
    );
}

export function AdminSummary(props: SummaryProps & { variant: keyof typeof themes }) {
    const { metrics } = props;
    const accents = [
        'bg-blue-50 text-blue-700', 'bg-emerald-50 text-emerald-700', 'bg-cyan-50 text-cyan-700',
        metrics.length === 5 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700',
        'bg-indigo-50 text-indigo-700', 'bg-amber-50 text-amber-700',
    ];
    return (
        <section className="overflow-hidden rounded-2xl border border-[#dfe7f2] bg-white">
            <AdminBanner {...props} />
            {props.statsFailed ? <Alert type="warning" showIcon message="Không tải được thống kê toàn hệ thống." /> :
                <dl aria-label="Thống kê toàn hệ thống" className={'grid grid-cols-2 gap-px bg-[#e6edf6] ' +
                    (metrics.length === 4 ? '@[650px]:grid-cols-4' : metrics.length === 5 ? '@[710px]:grid-cols-5' : '@[540px]:grid-cols-3 @[900px]:grid-cols-6')}>
                    {metrics.map(({ label, icon, value }, index) => <div key={label}
                        className="grid grid-cols-[auto_1fr] items-center gap-x-2 bg-white px-3 py-3 odd:last:col-span-2 @[710px]:odd:last:col-span-1 @[1000px]:gap-x-3 @[1000px]:px-5 @[1000px]:py-4">
                        <dt className="contents">
                            <span className={'row-span-2 grid size-8 place-items-center rounded-xl text-base @[1000px]:size-10 @[1000px]:text-xl ' + accents[index]}>{icon}</span>
                            <span className="text-[13px] font-medium text-slate-600">{label}</span>
                        </dt>
                        <dd className="text-[22px] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere] @[1000px]:text-2xl">{value?.toLocaleString('vi-VN') ?? '—'}</dd>
                    </div>)}
                </dl>}
        </section>
    );
}


export function AdminRecords<T extends object>(props: RecordsProps<T>) {
    const { entity, onRefresh, loading } = props;
    const filtered = props.status !== 'ALL' || !!props.search.trim();
    return <div className="interaction-page">
        <AdminSummary {...props} variant={props.rowKey === 'id' ? 'students' : 'attempts'} />
        <section className="interaction-panel">
            <div className="flex flex-wrap items-center gap-3 py-5">
                <h2 role="status" className="mr-auto w-full text-lg font-bold tracking-tight @[900px]:w-auto">
                    {loading ? 'Đang tải…' : props.total.toLocaleString('vi-VN') + ' ' + entity}
                </h2>
                <Input allowClear size="large" prefix={<SearchOutlined className="mr-1 text-slate-500" />} placeholder={props.placeholder}
                    style={{ width: 'min(100%, 370px)', fontSize: 14 }}
                    aria-label={props.placeholder} value={props.search} onChange={e => props.onSearch(e.target.value)} />
                <Select size="large" style={{ minWidth: 188, flex: '1 0 188px', maxWidth: 225 }} aria-label="Trạng thái" options={props.options} value={props.status} onChange={props.onStatus} />
                {filtered && <Button type="text" icon={<ClearOutlined />} onClick={props.onReset}>Xóa lọc</Button>}
            </div>
            {props.failed ? <Alert type="error" showIcon message={'Không tải được danh sách ' + entity + '.'}
                action={<Button onClick={onRefresh}>Thử lại</Button>} /> : <>
                <Table<T> className={'interaction-table records-table ' + (props.rowKey === 'id' ? 'account-list' : 'attempt-list')} size="middle" rowKey={props.rowKey} tableLayout="fixed"
                    columns={props.columns} dataSource={props.rows} loading={loading}
                    locale={{ emptyText: loading ? 'Đang tải…' : filtered ? 'Không tìm thấy kết quả phù hợp.' : 'Chưa có dữ liệu.' }}
                    pagination={createTablePagination({
                        variant: 'admin',
                        current: props.page,
                        pageSize: props.pageSize,
                        total: props.total,
                        onChange: props.onPage,
                        entityLabel: entity,
                    })} />
            </>}
        </section>
    </div>;
}

export function RecordDrawer({ id, title, icon, loading, onRetry, onClose, children }: {
    id?: string | null; title: string; icon: ReactNode; loading: boolean;
    onRetry: () => void; onClose: () => void; children: ReactNode;
}) {
    return <AppDrawer open={!!id} viewKey={id ?? undefined} onClose={onClose} width={640}
        styles={{ header: { background: '#edf5ff' } }}
        title={<span className="flex items-center gap-3 text-xl font-bold text-[#101f3d]">
            <span className="grid size-10 place-items-center rounded-xl bg-[#1756c9] text-white">{icon}</span>{title}
        </span>} footer={<Button onClick={onClose}>Đóng</Button>}>
        {loading ? <Skeleton active /> : children ?
            <article className="grid gap-6 text-[#101f3d] [overflow-wrap:anywhere] [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-bold [&_dt]:text-[13px] [&_dt]:text-slate-600 [&_dd]:font-semibold">
                {children}
            </article> :
            <Alert type="error" showIcon message="Không tải được thông tin chi tiết." action={<Button onClick={onRetry}>Thử lại</Button>} />}
    </AppDrawer>;
}
