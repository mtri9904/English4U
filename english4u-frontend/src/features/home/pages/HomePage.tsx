import { HeroSection } from '../components/HeroSection'
import { FeaturesSection } from '../components/FeaturesSection'
import { StudentTools } from '../components/StudentTools'
import { AccentMap, WordMap } from '../components/Discovery'
import './home.css'

export function HomePage() {
    return (
        <div className="e4-home">
            <HeroSection />
            <FeaturesSection />
            <AccentMap />
            <StudentTools />
            <WordMap />
        </div>
    )
}
