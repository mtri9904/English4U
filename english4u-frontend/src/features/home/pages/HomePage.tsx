import { HeroSection } from '../components/HeroSection'
import { FeaturesSection } from '../components/FeaturesSection'
import { StudentTools } from '../components/StudentTools'
import './home.css'

export function HomePage() {
    return (
        <div className="e4-home">
            <HeroSection />
            <FeaturesSection />
            <StudentTools />
        </div>
    )
}
