import { useMemo, useState } from 'react';
import { Input, Table } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { createTablePagination } from '@/components/AppPagination';
import type { LeaderboardCategory, LeaderboardItem } from '../types/leaderboard.types';
import { createAdminLeaderboardColumns } from '../configs/adminLeaderboard.columns';

interface Props {
    items: LeaderboardItem[];
    activeLearners: number;
    category: LeaderboardCategory;
}

export function AdminLeaderboardTable({ items, activeLearners, category }: Props) {
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [size, setSize] = useState(10);
    const query = search.trim().toLowerCase();
    const rows = useMemo(() => !query ? items : items.filter(item =>
        [item.displayName, item.email, item.topBadge].some(value => value?.toLowerCase().includes(query))
    ), [items, query]);
    const columns = useMemo(() => createAdminLeaderboardColumns(category), [category]);

    return <>
        <div className="my-5 flex flex-wrap items-center justify-between gap-3">
            <div>
                <h2 className="text-lg font-bold">Bảng xếp hạng</h2>
                <p className="text-[13px] text-slate-600" aria-live="polite">{query
                    ? `Tìm thấy ${rows.length} trong số ${items.length} học viên`
                    : `${activeLearners} trong số ${items.length} học viên đã luyện tập trong kỳ`}</p>
            </div>
            <Input placeholder="Tìm tên, email hoặc huy hiệu" aria-label="Tìm học viên"
                className="w-full! @[660px]:max-w-96" size="large" allowClear prefix={<SearchOutlined className="text-slate-500" />}
                value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <Table className="interaction-table ranking-table tabular-nums" dataSource={rows} columns={columns} rowKey="userId"
            locale={{ emptyText: query ? 'Không tìm thấy học viên phù hợp.' : 'Chưa có học viên tham gia.' }}
            pagination={createTablePagination({
                variant: 'admin', entityLabel: 'học viên', total: rows.length, pageSize: size,
                current: Math.min(page, Math.max(1, Math.ceil(rows.length / size))),
                onChange: (next, count) => { setSize(count); setPage(count === size ? next : 1); },
            })} />
    </>;
}
