import { Avatar, type AvatarProps } from 'antd';
import { TeamOutlined } from '@ant-design/icons';

type UserAvatarProps = Pick<AvatarProps, 'size' | 'style' | 'icon'> & {
    name?: string | null;
    src?: string | null;
    group?: boolean;
    level?: number;
};

export function UserAvatar({ name, src, group, level, icon, style, ...props }: UserAvatarProps) {
    const fallbackIcon = group ? <TeamOutlined /> : icon;
    const initial = Array.from(name?.trim() || '?')[0].toUpperCase();
    const avatar = (
        <Avatar {...props} aria-hidden="true" style={{ flexShrink: 0, ...style }}
            src={fallbackIcon ? undefined : src?.trim() || undefined} icon={fallbackIcon}>
            {fallbackIcon ? null : initial}
        </Avatar>
    );
    if (!level || level < 1) return avatar;

    return (
        <span className="user-avatar-level relative inline-flex shrink-0 align-middle">
            {avatar}
            <span title={`Cấp ${level}`}
                className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-solid border-white bg-[#1756c9] px-0.5 text-[11px] font-bold leading-none text-white tabular-nums">
                <span className="sr-only">Cấp </span>{level}
            </span>
        </span>
    );
}
