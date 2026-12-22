import { GoogleLoginButton } from './GoogleLoginButton'
import { AuthDivider } from './AuthDivider'

export function SocialLogin() {
    return (
        <div className="auth-social">
            <AuthDivider text="hoặc" />
            <GoogleLoginButton redirectTo="/app" />
        </div>
    )
}
