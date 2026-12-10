import { Nav } from '@/components/site/nav'
import { Hero } from '@/components/site/hero'
import { Overview } from '@/components/site/overview'
import { Team } from '@/components/site/team'

export default function Home() {
  return (
    <main>
      <Nav />
      <Hero />
      <Overview />
      <Team />
    </main>
  )
}
