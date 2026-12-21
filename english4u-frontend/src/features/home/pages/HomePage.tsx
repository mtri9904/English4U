import { HeroSection } from '../components/HeroSection'
import { FeaturesSection } from '../components/FeaturesSection'
import { SpeakingCoachDemo } from '../components/SpeakingCoachDemo'
import { WritingFeedbackDemo } from '../components/WritingFeedbackDemo'
import { ExamGeneratorDemo } from '../components/ExamGeneratorDemo'
import { ExamSimulatorShowcase } from '../components/ExamSimulatorShowcase'
import { CallToAction } from '../components/CallToAction'

export function HomePage() {
    return (
        <div style={{ minHeight: '100vh', overflowX: 'hidden' }}>
            <HeroSection />
            <FeaturesSection />
            <SpeakingCoachDemo />
            <WritingFeedbackDemo />
            <ExamGeneratorDemo />
            <ExamSimulatorShowcase />
            <CallToAction />
        </div>
    )
}
