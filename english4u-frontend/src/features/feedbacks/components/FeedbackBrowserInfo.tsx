import { ChromeFilled, DesktopOutlined, GlobalOutlined, MobileOutlined, TabletOutlined, WindowsFilled } from '@ant-design/icons';
import { Typography } from 'antd';

const browsers: [string, RegExp][] = [
    ['Edge', /(?:Edg(?:A|iOS|e)?)\/(\d+)/],
    ['Opera', /(?:OPR|OPiOS)\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
];

function describeDevice(ua: string) {
    const android = ua.includes('Android');
    const tablet = /iPad|Tablet/.test(ua) || (android && !ua.includes('Mobile'));
    const mobile = /Mobile|iPhone|iPod/.test(ua);
    const windows = ua.includes('Windows');
    const os = android ? 'Android' : ua.includes('iPad') ? 'iPadOS' : /iPhone|iPod/.test(ua) ? 'iOS'
        : ua.includes('Windows NT 10.0') ? 'Windows 10 / 11' : windows ? 'Windows'
        : ua.includes('Macintosh') ? 'macOS' : ua.includes('CrOS') ? 'ChromeOS'
        : ua.includes('Linux') ? 'Linux' : 'Chưa rõ';
    const device = tablet ? 'Máy tính bảng' : mobile ? 'Điện thoại'
        : windows || /Macintosh|CrOS|Linux/.test(ua) ? 'Máy tính' : 'Chưa rõ';
    return { os, device, DeviceIcon: tablet ? TabletOutlined : mobile ? MobileOutlined : DesktopOutlined };
}

export function FeedbackBrowserInfo({ userAgent }: { userAgent: string }) {
    const browser = browsers.find(([, pattern]) => pattern.test(userAgent));
    const { os, device, DeviceIcon } = describeDevice(userAgent);
    const fields = [
        { label: 'Trình duyệt', value: browser ? `${browser[0]} ${browser[1].exec(userAgent)?.[1]}` : 'Chưa rõ',
            Icon: browser?.[0] === 'Chrome' ? ChromeFilled : GlobalOutlined },
        { label: 'Hệ điều hành', value: os, Icon: os.startsWith('Windows') ? WindowsFilled : DesktopOutlined },
        { label: 'Thiết bị', value: device, Icon: DeviceIcon },
    ];
    return (
        <section className="min-w-0">
            <h3 className="mb-3 text-base font-semibold">Thông tin trình duyệt</h3>
            <div className="rounded-xl border border-blue-100 bg-slate-50 px-4">
                <dl className="grid gap-3 py-4 sm:grid-cols-3">
                    {fields.map(({ label, value, Icon }) => (
                        <div key={label} className="flex items-center justify-between gap-1 sm:block">
                            <dt className="flex items-center gap-1.5 text-xs text-slate-600">
                                <Icon className="text-sm text-blue-700" />{label}
                            </dt>
                            <dd className="font-semibold text-slate-900 sm:mt-1">{value}</dd>
                        </div>
                    ))}
                </dl>
                <details className="border-t border-slate-200">
                    <summary className="cursor-pointer py-3 text-sm font-medium text-blue-700">User-Agent gốc</summary>
                    <Typography.Paragraph className="!mb-3 font-mono !text-xs !leading-5 [overflow-wrap:anywhere]"
                        copyable={{ text: userAgent, tooltips: ['Sao chép', 'Đã sao chép'] }}>
                        {userAgent}
                    </Typography.Paragraph>
                </details>
            </div>
        </section>
    );
}
