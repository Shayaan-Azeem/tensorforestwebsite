import { Nav } from '@/components/site/nav'
import { Hero } from '@/components/site/hero'
import { Story } from '@/components/site/story'
import { DroneSection } from '@/components/site/drone-section'
import { SurveySection } from '@/components/site/survey-section'
import { FireSection } from '@/components/site/fire-section'
import { CarbonSection } from '@/components/site/carbon-section'
import { Team } from '@/components/site/team'

export default function Home() {
  return (
    <main>
      <Nav />
      <Hero />
      <Story />
      <DroneSection />
      <SurveySection />
      <FireSection />
      <CarbonSection />
      <Team />
    </main>
  )
}
