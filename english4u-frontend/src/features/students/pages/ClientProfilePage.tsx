import '../components/profile/profile.css';
import { LevelProgress } from '@/features/gamification/LevelProgress';
import { message } from 'antd';
import { useNavigate } from 'react-router-dom';
import { PageLoadingState, PageErrorState } from '@/components';
import {
    useChangePasswordMutation,
    useUpdateProfileMutation,
    useUserProfileQuery,
} from '@/features/students';
import { uploadToCloudinary } from '@/shared/lib/cloudinary';
import {
    ProfileHeroHeader,
    ProfileStatCards,
    ProfileEditFormCard,
    ProfilePasswordCard,
    ProfileStreakCard,
    type ProfileFormValues,
} from '../components/profile';

export const ClientProfilePage = () => {
    const navigate = useNavigate();
    const { data: profile, isLoading, isError, refetch } = useUserProfileQuery();
    const updateProfileMutation = useUpdateProfileMutation();
    const changePasswordMutation = useChangePasswordMutation();

    const handleUpdateProfile = async (values: ProfileFormValues) => {
        try {
            await updateProfileMutation.mutateAsync({
                displayName: values.displayName,
                avatarUrl: profile?.avatarUrl || undefined,
                phone: values.phone,
                department: profile?.department || undefined,
                position: values.position,
                notes: profile?.notes || undefined,
            });
            message.success('Đã lưu cập nhật hồ sơ.');
        } catch (error: any) {
            message.error(error?.response?.data?.message || 'Không thể cập nhật hồ sơ.');
        }
    };

    const handleAvatarUpload = async (file: File) => {
        const hide = message.loading('Đang tải ảnh đại diện...', 0);

        try {
            const avatarUrl = await uploadToCloudinary(file, 'image');
            await updateProfileMutation.mutateAsync({
                displayName: profile?.displayName || '',
                avatarUrl,
                phone: profile?.phone || undefined,
                department: profile?.department || undefined,
                position: profile?.position || undefined,
                notes: profile?.notes || undefined,
            });
            message.success('Ảnh đại diện đã được cập nhật.');
        } catch (error: any) {
            message.error(error?.message || 'Không thể tải ảnh lên.');
        } finally {
            hide();
        }

        return false;
    };

    const handleChangePassword = async (values: { oldPassword: string; newPassword: string }) => {
        try {
            await changePasswordMutation.mutateAsync(values);
            message.success('Đổi mật khẩu thành công.');
            return true;
        } catch (error: any) {
            message.error(error?.response?.data?.message || 'Không thể đổi mật khẩu.');
            return false;
        }
    };

    if (isLoading) {
        return <PageLoadingState type="spin" tip="Đang tải hồ sơ học viên..." />;
    }

    if (isError || !profile) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'calc(75vh)', width: '100%' }}>
                <PageErrorState
                    title="Không thể tải thông tin hồ sơ"
                    onRetry={() => refetch()}
                />
            </div>
        );
    }

    return (
        <div className="learner-profile">
            <ProfileHeroHeader profile={profile} onAvatarUpload={handleAvatarUpload} onNavigate={navigate} />
            <div className="profile-column">
                <ProfileEditFormCard profile={profile} isUpdating={updateProfileMutation.isPending} onUpdate={handleUpdateProfile} />
                <ProfilePasswordCard isChanging={changePasswordMutation.isPending} onChangePassword={handleChangePassword} />
            </div>
            <aside className="profile-column">
                {profile.gamification.nextLevelExperience > 0 && <section className="profile-panel">
                    <h2 style={{ marginBottom: 16 }}>Cấp độ và kinh nghiệm</h2>
                    <LevelProgress stats={profile.gamification} detailed />
                </section>}
                <ProfileStatCards profile={profile} />
                <ProfileStreakCard profile={profile} />
            </aside>
        </div>
    );
};
