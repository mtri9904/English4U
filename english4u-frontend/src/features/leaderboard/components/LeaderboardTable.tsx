import React, { useMemo } from 'react';
import { Table } from 'antd';
import { createTablePagination } from '@/components/AppPagination';
import type { LeaderboardItem } from '../types/leaderboard.types';
import { createLeaderboardColumns } from '../configs/leaderboard.columns';

interface LeaderboardTableProps {
    items: LeaderboardItem[];
    total: number;
    page: number;
    onPage: (page: number) => void;
    currentUserRank?: LeaderboardItem | null;
}

export const LeaderboardTable: React.FC<LeaderboardTableProps> = ({ items, currentUserRank, total, page, onPage }) => {
    // Only display from rank 4 onwards in the table, as 1, 2, 3 are on the podium!
    const tableData = useMemo(() => items.filter((x) => x.rank > 3), [items]);

    const columns = useMemo(() => createLeaderboardColumns(), []);

    if (!tableData.length) return null;
    return (
        <>
            {currentUserRank && currentUserRank.rank > 3 && (
                <div className="ach-self">
                    <strong>#{currentUserRank.rank} · {currentUserRank.displayName} (Bạn){currentUserRank.level > 0 && ` · Cấp ${currentUserRank.level}`}</strong>
                    <span>{currentUserRank.primaryMetricLabel} · {currentUserRank.secondaryMetricLabel}</span>
                </div>
            )}
            <Table rowKey="userId" columns={columns} dataSource={tableData} scroll={{ x: 720 }}
                pagination={total > 10 ? createTablePagination({
                    pageSize: 10, current: page, total, onChange: onPage, showSizeChanger: false, entityLabel: 'học viên',
                }) : false} />
        </>
    );
};
