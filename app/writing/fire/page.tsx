import { Article, Figure, H2, H3, List, P, Pair } from '@/components/article/article'
import { FireSection } from '@/components/site/fire-section'

export const metadata = { title: 'From vegetation map to fire model — TensorForest' }

export default function Page() {
  return (
    <Article
      title="From vegetation map to fire model"
      subtitle="A teaching model on the December 2024 survey"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<img src="/writing/fire.jpg" alt="A fire front spreading across the surveyed field toward the forest" className="block aspect-[2/1] w-full bg-night object-cover" />}
      overview={
        <>
          The reason to map vegetation is to know what would happen if it burned. This is a small fire-spread model we built on top of our survey, how it works,
          and, more importantly, everything it leaves out. It’s a way to see what a fuel map is for, not a forecast.
        </>
      }
      next={{ href: '/writing/soil-carbon', title: 'Predicting peatland carbon from space' }}
    >
      <P>
        A vegetation map on its own is a picture. Fire managers care about it because different vegetation burns differently: dry grass catches fast and burns
        out quickly, a forest stand is slower to catch but holds heat for much longer. To show what our maps could feed into, we turned the survey into a fuel
        map and let a fire loose on it.
      </P>
      <P>
        Before anything else: the spread rates in this model are made up. They’re chosen to behave in a plausible way relative to each other, not measured, and
        not calibrated to Oakville. Read the results as a demonstration of the idea.
      </P>

      <H2>From survey to fuel map</H2>
      <P>
        We laid a grid of 1.5 m cells over the surveyed area. Each cell takes the label of the nearest aerial photo: if that photo came from one of the forest
        flights, the cell is forest stand; if it came from a field flight, it’s dormant grass. Cells outside the photo footprint have no fuel.
      </P>
      <Pair
        a="We could have classified each cell from its NDVI instead. But our NDVI is relative and uncalibrated, and paved paths read higher than the dormant grass."
        b="The flight label is crude, but it’s honest. We know which flights were over the forest, so the boundary it gives is the one we actually flew."
      />
      <P>
        That gives two fuel classes on a 184 × 179 grid. Real fuel maps have many more: the Canadian Forest Fire Behavior Prediction system, for example,
        separates conifer, deciduous, mixed-wood, slash and grass fuel types, each with its own behaviour.
      </P>

      <H2>The model</H2>
      <P>
        It’s a cellular automaton, the simplest kind of spread model. Every cell is unburned, burning or burned out. On each tick, every burning cell tries to
        ignite each of its eight neighbours, and each burning cell counts down until it burns out.
      </P>
      <H3>Three things decide whether a neighbour catches</H3>
      <List
        items={[
          <>The neighbour’s fuel. Grass catches with probability 0.58 per tick; forest with 0.30.</>,
          <>Distance. Diagonal neighbours are farther away, so their chance is scaled by 0.72.</>,
          <>Wind. The chance is multiplied by exp(2.4 × strength × alignment), where alignment is +1 straight downwind and −1 straight upwind. A strong wind makes
            the fire run with it and almost stop against it.</>,
        ]}
      />
      <P>
        How long a cell burns depends on its fuel too. Grass burns for 4 ticks and forest for 13, plus a random 0 to 2. That one difference produces most of the
        behaviour you see: grass carries a fast, thin front, and forest burns slower but stays alight long after the front has passed.
      </P>
      <Figure n={1} wide caption="The model running on our fuel map. Click anywhere to start a fire, and change the wind direction and strength. Yellow is grass, green is forest.">
        <FireSection bare />
      </Figure>

      <H2>What it shows</H2>
      <P>
        A fire started in the field races across the grass. When it reaches the forest it slows down but leaves a wide band of cells still burning behind the front. Turn the wind around and the same fire barely moves upwind.
      </P>
      <P>
        None of that is surprising to anyone who studies fire. The point is that it comes straight out of the map: draw the forest boundary somewhere else and the
        fire behaves differently. Better maps make better models.
      </P>

      <H2>What it leaves out</H2>
      <P>
        Almost everything that makes real fire hard to predict.
      </P>
      <List
        items={[
          'Fuel moisture and weather. December fuels are wet; a summer drought changes everything.',
          'Terrain. Fire runs faster uphill, and this model treats the ground as flat.',
          'Canopy structure. Whether a fire stays on the ground or climbs into the crowns depends on canopy height and the gap beneath it, which is exactly what our LiDAR measures, and this model ignores.',
          'Spotting, firebreaks, suppression, and everything people do.',
        ]}
      />
      <P>
        Established fire-growth models handle these with fuel types, weather streams and terrain. What they need from us is the input: a fuel map detailed and
        accurate enough to trust. That’s the part we’re working on.
      </P>
    </Article>
  )
}
