import type { ReactNode } from 'react';
import { Empty, Progress } from 'antd';

interface Props {
    title: string;
    scope: string;
    icon: ReactNode;
    total: number;
    rows: { id: string; title: string; detail: string; xpReward: number; count: number; rate: number }[];
}

export function AchievementList({ title, scope, icon, total, rows }: Props) {
    return <>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mb-3 text-slate-600">{scope} · {total} học viên</p>
        {!rows.length ? <Empty description="Chưa có dữ liệu thống kê." /> :
            <ul className="divide-y divide-slate-200">
                {rows.map(row => <li key={row.id} className="grid items-center gap-2 py-4 @[640px]:grid-cols-2 @[640px]:gap-8">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-xl text-indigo-700">{icon}</span>
                        <div><h3 className="font-semibold">{row.title}</h3><small>{row.detail} · +{row.xpReward} XP</small></div>
                    </div>
                    <div className="tabular-nums">
                        <div className="flex justify-between"><span>{row.count}/{total} học viên</span>
                            <strong>{total ? row.rate.toLocaleString('vi-VN') + '%' : '—'}</strong></div>
                        <Progress percent={row.rate} showInfo={false} strokeColor="#1756c9" />
                    </div>
                </li>)}
            </ul>}
    </>;
}
