import type { AdminDashboardDto } from '../../types/adminDashboard.types';
import { Cell, Pie, PieChart, Tooltip } from 'recharts';

const colors: Record<string, string> = {
    reading: '#2462d7', listening: '#8054d9', speaking: '#0a967e', writing: '#ec9130', fulltest: '#48778e',
};

export function AdminAnalyticsCharts({ rows }: { rows: AdminDashboardDto['attemptsBySkill'] }) {
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const entries = rows.map(row => ({ ...row, fill: colors[row.name.toLowerCase()] ?? '#657591' }));
    return <section>
        <h2>Lượt thi theo kỹ năng</h2>
        {!total ? <p className="cms-empty">Chưa có lượt thi để thống kê.</p> :
            <div className="cms-chart">
                <div className="cms-ring">
                    <PieChart width={180} height={180}>
                        <Pie data={entries} dataKey="value" innerRadius={63} outerRadius={84}
                            startAngle={90} endAngle={-270} paddingAngle={2} isAnimationActive={false}>
                            {entries.map(row => <Cell key={row.name} fill={row.fill} />)}
                        </Pie>
                        <Tooltip />
                    </PieChart>
                    <div><b>{total.toLocaleString('vi-VN')}</b><small>Lượt thi</small></div>
                </div>
                <ul>{entries.map(row => <li key={row.name}>
                    <i style={{ background: row.fill }} />{row.name}
                    <b>{row.value.toLocaleString('vi-VN')}</b>
                    <small>{Math.round(row.value * 100 / total)}%</small>
                </li>)}</ul>
            </div>}
    </section>;
}
