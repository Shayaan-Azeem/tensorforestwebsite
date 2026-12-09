import { Article, Figure, H2, H3, List, P, Pair } from '@/components/article/article'
import { FireSection } from '@/components/site/fire-section'
import { BurnCurves, SpreadRule } from "@/components/article/charts"

export const metadata = {
  title: 'From fuel map to fire model | TensorForest',
  description: 'Turning our Oakville survey footprints into a 184 by 179 fuel grid and running an illustrative wind driven cellular automaton on top of it.',
  openGraph: {
    title: 'From fuel map to fire model | TensorForest',
    description: 'Turning our Oakville survey footprints into a 184 by 179 fuel grid and running an illustrative wind driven cellular automaton on top of it.',
    images: ['/writing/fire.jpg'],
  },
}

export default function Page() {
  return (
    <Article
      chapter="Part 03 of 04"
      title="From fuel map to fire model"
      subtitle="An illustrative model on the December 2024 survey"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<img src="/writing/fire.jpg" alt="Illustrative fire front spreading across the surveyed field toward the forest" className="block aspect-[2/1] w-full bg-night object-cover" />}
      overview={
        <>
          A vegetation map on its own is just a picture. We built this small fire spread model for the site to show what a fuel map actually feeds into, how a basic cellular automaton works on top of our Oakville survey, and everything it leaves out. It’s illustrative and uncalibrated, not a forecast.
        </>
      }
      findings={[
        ['184 × 179', 'Fuel grid cells (~1.5 m each)'],
        ['2 classes', 'Dormant grass vs forest stand'],
        ['0.58 vs 0.30', 'Base ignition probability per tick'],
        ['4 vs 13', 'Burn duration in ticks'],
      ]}
      prev={{ href: '/writing/lidar-ndvi', title: 'What the LiDAR and NDVI showed' }}
      next={{ href: '/writing/soil-carbon', title: 'Predicting peatland carbon from space' }}
    >
      <P>
        Different vegetation burns in completely different ways. Dry grass catches easily and burns out fast; a forest stand slows the front down but holds heat for much longer. To show why mapping fuel matters, we converted our December Oakville survey into a two-class fuel grid and ran a fire simulation on top of it.
      </P>
      <P>
        One thing up front: the spread numbers in this model are made up. They’re relative values picked to behave plausibly next to each other, not field measurements and not calibrated to Oakville. Treat this as a visual demo of how fuel boundaries change fire behaviour, nothing more.
      </P>

      <H2>Turning the survey into a fuel grid</H2>
      <P>
        We laid a 184 × 179 grid of roughly 1.5 m cells across the surveyed area. Each cell inherits the label of the nearest photo’s flight: forest flights become forest stand, field flights become dormant grass, and cells outside the photo footprint get no fuel.
      </P>
      <Pair
        a="The tempting route was classifying each cell directly from NDVI. Problem is, our NDVI is uncalibrated and paved paths scored higher than dormant field grass."
        b="Flight labels are crude, but at least they’re honest. We know which runs flew over trees and which flew over the field, so the boundary matches what we actually surveyed."
      />
      <P>
        Real wildfire systems have way more than two fuel classes. Canada’s Forest Fire Behavior Prediction system separates conifer, deciduous, mixed-wood, slash, and grass fuel types, each with its own behaviour. Ours is stripped down to grass vs forest.
      </P>

      <H2>How the cellular automaton works</H2>
      <P>
        This is about the simplest spread model you can write. Every cell is in one of three states: unburned, burning, or burned out. On every tick, each burning cell rolls to ignite its eight neighbours and counts down one tick toward burning out.
      </P>
      <H3>Three things set the ignition odds</H3>
      <List
        items={[
          <>Fuel class: dormant grass ignites with probability 0.58 per tick; forest stand with 0.30.</>,
          <>Diagonal distance: corner neighbours sit farther away, so their chance is multiplied by 0.72.</>,
          <>Wind: multiplied by exp(2.4 × strength × alignment), where alignment is +1 straight downwind and −1 straight upwind. Crank the wind up and the fire sprints downwind while barely creeping back against it.</>,
        ]}
      />
      <P>
        Burn duration splits the two fuels even further. Grass burns for 4 ticks, while forest burns for 13 ticks (plus 0 to 2 random ticks). That gap is what produces the main visual difference: grass carries a fast, thin flame front, while the forest slows it down and leaves a thick band still burning behind the edge.
      </P>
      <Figure n={1} caption="The entire spread rule. Each square is a neighbour of one burning cell; the number is its chance of catching on the next tick. Drag the wind to see the odds tilt downwind.">
        <SpreadRule />
      </Figure>
      <Figure n={2} wide caption="The illustrative model running on our Oakville fuel map. Click anywhere to light a fire and adjust wind direction or strength. Yellow is dormant grass, green is forest.">
        <FireSection bare />
      </Figure>

      <H2>What it shows, and what it skips</H2>
      <P>
        Light a fire in the field and it races across the grass, slows when it hits the trees, and lingers there. Flip the wind around and the front stalls out. None of that will surprise anyone who works in fire. The point is that the shape of the burn comes directly from the fuel map. Move the forest edge and the whole run changes.
      </P>
      <Figure n={3} caption="How much of each fuel the fire reaches, with and without wind, from the same spot in the field. Simulated with the model above, one seeded run each.">
        <BurnCurves />
      </Figure>
      <P>
        At the same time, this toy model skips almost everything that makes real wildfires hard to predict:
      </P>
      <List
        items={[
          'Moisture and weather. December fuels are wet; a summer drought is a completely different story.',
          'Terrain slope. Fire runs much faster uphill, and our grid treats the ground as flat.',
          'Canopy structure and crown fire. Whether flames stay on the ground or climb into treetops depends on canopy height and the vertical gap below it, which is literally what our LiDAR measures and this model ignores.',
          'Spotting, firebreaks, suppression, and everything people do.',
        ]}
      />
      <P>
        Operational fire-growth models already handle weather, slope, and fuel physics. What they need from people like us is the input: a fuel map detailed and accurate enough to trust. That’s the half of the problem our drone is built for.
      </P>
    </Article>
  )
}
