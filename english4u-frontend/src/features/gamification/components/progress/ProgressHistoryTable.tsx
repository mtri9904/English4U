import React, { useMemo } from 'react';
import { Table, Select, Empty } from 'antd';

import { createTablePagination } from '@/components/AppPagination';
import { APP_EMPTY_IMAGE } from '@/components/AppEmpty';
import {
    createProgressHistoryColumns,
    type HistoryTableRecord,
} from '../../configs/progressHistory.columns';

export type { HistoryTableRecord };



interface ProgressHistoryTableProps {
    historySkill: string;
    onChangeHistorySkill: (skill: string) => void;
    tableData: HistoryTableRecord[];
    onNavigateToSessionSubmit: (sessionId: string) => void;
}

export const ProgressHistoryTable: React.FC<ProgressHistoryTableProps> = ({
    historySkill,
    onChangeHistorySkill,
    tableData,
    onNavigateToSessionSubmit,
}) => {
    const columns = useMemo(
        () => createProgressHistoryColumns({ onNavigateToSessionSubmit }),
        [onNavigateToSessionSubmit]
    );

    return (
        <section className="ach-panel">
            <div className="ach-head">
                <div>
                    <h2>Lịch sử làm bài</h2>
                    <p>{tableData.length} lượt làm bài</p>
                </div>
                <Select aria-label="Lọc kỹ năng · Lịch sử làm bài"
                    value={historySkill}
                    onChange={onChangeHistorySkill}
                    style={{ width: 160 }}
                    options={[
                        { value: 'ALL', label: 'Tất cả kỹ năng' },
                        { value: 'READING', label: 'Reading' },
                        { value: 'LISTENING', label: 'Listening' },
                        { value: 'WRITING', label: 'Writing' },
                        { value: 'SPEAKING', label: 'Speaking' },
                    ]}
                />
            </div>

            <Table key={historySkill} scroll={{ x: 820 }}
                dataSource={tableData}
                pagination={createTablePagination({ pageSize: 6, showSizeChanger: false, entityLabel: 'lịch sử' })}
                className="custom-table"
                locale={{
                    emptyText: (
                        <Empty
                            description="Chưa có dữ liệu làm bài thi."
                            image={APP_EMPTY_IMAGE}
                            imageStyle={{ height: 88 }}
                        />
                    ),
                }}
                columns={columns}
            />
        </section>
    );
};
