import { Avatar, Button, Upload } from 'antd';
import { ArrowRightOutlined, CameraOutlined } from '@ant-design/icons';
import { formatDateTimeToMinute } from '@/shared/lib/dateTime';
import type { UserProfileDto } from '../../types/user.types';

export interface ProfileHeroHeaderProps {
    profile: UserProfileDto;
    onAvatarUpload: (file: File) => Promise<boolean>;
    onNavigate: (path: string) => void;
}

export const ProfileHeroHeader: React.FC<ProfileHeroHeaderProps> = ({
    profile,
    onAvatarUpload,
    onNavigate,
}) => {
    const name = profile.displayName || 'Học viên English4U';
    return (
        <header className="profile-cover">
            <Upload accept="image/*" showUploadList={false} beforeUpload={onAvatarUpload}>
                <button type="button" className="profile-photo" aria-label="Đổi ảnh đại diện">
                    <Avatar size={94} src={profile.avatarUrl || 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + profile.id}>
                        {name.charAt(0).toUpperCase()}
                    </Avatar>
                    <CameraOutlined />
                </button>
            </Upload>
            <div className="profile-name">
                <h1>{name}</h1>
                <p>{profile.role === 'Student' ? 'Học viên' : profile.role || 'Học viên'} · {profile.isActive ? 'Đang hoạt động' : 'Tài khoản tạm khóa'}</p>
                <small>Tham gia từ {formatDateTimeToMinute(profile.createdAt) || '—'}</small>
            </div>
            <Button type="primary" size="large" onClick={() => onNavigate('/app/practice')}>
                Luyện thi <ArrowRightOutlined />
            </Button>
        </header>
    );
};
