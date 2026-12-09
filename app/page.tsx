import { Nav } from '@/components/site/nav'
import { Hero } from '@/components/site/hero'
import { Story } from '@/components/site/story'
import { Work } from '@/components/site/work'
import { Team } from '@/components/site/team'

export default function Home() {
  return (
    <main>
      <Nav />
      <Hero />
      <Story />
      <Work />
      <Team />
    </main>
  )
}
