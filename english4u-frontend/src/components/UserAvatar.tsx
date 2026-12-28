import { Avatar, type AvatarProps } from 'antd';
import { TeamOutlined } from '@ant-design/icons';

type UserAvatarProps = Pick<AvatarProps, 'size' | 'style' | 'icon'> & {
    name?: string | null;
    src?: string | null;
    group?: boolean;
};

export function UserAvatar({ name, src, group, icon, style, ...props }: UserAvatarProps) {
    const fallbackIcon = group ? <TeamOutlined /> : icon;
    const initial = Array.from(name?.trim() || '?')[0].toUpperCase();
    return (
        <Avatar {...props} aria-hidden="true" style={{ flexShrink: 0, ...style }}
            src={fallbackIcon ? undefined : src?.trim() || undefined} icon={fallbackIcon}>
            {fallbackIcon ? null : initial}
        </Avatar>
    );
}
