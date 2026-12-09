import { Article, Figure, H2, H3, List, Numbers, P, Pair } from '@/components/article/article'
import { CompareFigure, NdviHistogram, ReliefStrip, TerrainFigure, TracksFigure } from '@/components/article/figures'

export const metadata = { title: 'What the LiDAR and NDVI showed — TensorForest' }

export default function Page() {
  return (
    <Article
      title="What the LiDAR and NDVI showed"
      subtitle="Survey flown 11 December 2024, Oakville"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<img src="/survey/frame_219_raw.jpg" alt="A full-spectrum aerial frame of the forest edge and a trail junction" className="block aspect-[16/10] w-full object-cover" />}
      overview={
        <>
          In December we flew our drone five times over a forest block in Oakville and the open field beside it. This is what came back: 973 photos and 592
          LiDAR readings, how much of it survived cleaning, and what it says about the forest.
        </>
      }
      next={{ href: '/writing/fire', title: 'From vegetation map to fire model' }}
    >
      <P>
        The question was simple: can a cheap drone tell a forest from a field, and measure how tall the forest is? The answer turned out to be yes, with a lot
        of caveats. Most of the work was figuring out which data to trust.
      </P>

      <H2>The flights</H2>
      <P>
        We flew three flights over the forest and two over the field: Old Forest, Forest 1, Forest 2, Field 1 and Field 2. The field flights matter as much as the
        forest ones. Because there’s nothing tall in the field, they tell us what the sensors read when there’s nothing to find.
      </P>
      <Figure n={1} wide caption="Every logged LiDAR sample, coloured by flight, over the photo mosaic. The logger only recorded a sample every few seconds, which is why the tracks are sparse.">
        <TracksFigure />
      </Figure>

      <H2>What survived cleaning</H2>
      <P>
        The camera shot a frame every one to three seconds from the moment it was switched on, so a lot of the 973 photos are of the ground before take-off and after landing.
        We sorted them by sharpness and by whether the drone was airborne.
      </P>
      <Numbers items={[['489', 'aerial frames paired with a LiDAR reading'], ['435', 'blurry close-ups of the ground'], ['38', 'sharp, but taken on the ground'], ['11', 'airborne, but the logger was paused']]} />
      <P>
        Sharpness did most of the work. Real aerial frames scored around 25 and up on our measure; close-ups of grass in the camera’s face scored below 15. Of the
        592 log rows, 584 were usable. Seven were dropped because the drone was tilted too far for the LiDAR reading to mean anything, and one held the
        rangefinder’s 180 m error code.
      </P>
      <H3>Matching photos to readings</H3>
      <P>
        The camera and the logger keep separate clocks. Lining up their GPS tracks showed the camera was 1 s behind; after shifting it, photo and log positions
        agree to a median of 4.6 m. Each photo was then paired with the LiDAR reading closest in time, within 10 s.
      </P>

      <H2>NDVI</H2>
      <P>
        Our camera has had its infrared filter removed, so the red channel picks up near-infrared light, which healthy leaves reflect strongly. We compute NDVI
        as (red − blue) / (red + blue). With no calibration target in the scene it’s a relative number: good for comparing one part of the survey with another,
        not for comparing with a satellite.
      </P>
      <Figure n={2} caption="The same frame as the camera saw it and as NDVI. Drag across the image to compare.">
        <CompareFigure ids={[[253, 'Over the forest'], [219, 'Forest edge'], [123, 'Field and path'], [397, 'Open field']]} />
      </Figure>

      <H3>Can we trust JPEGs?</H3>
      <Pair
        a="The camera saves JPEGs, which go through tone curves and colour processing. NDVI is a ratio, so any processing that treats red and blue differently could bend it."
        b="So we also shot RAW files and converted them with GoPro’s open-source gpr tool. Across 102 frames, JPEG NDVI and RAW NDVI correlate at r = 0.991."
      />
      <P>
        That was good news: for this camera, the JPEGs are fine.
      </P>

      <H3>Forest against field</H3>
      <P>
        Forest frames scored a median NDVI of 0.385; field frames scored 0.231. That’s about 1.7 times greener, which makes sense in December, when the field grass
        is dormant and frosted. By flight, the forest medians were 0.326, 0.472 and 0.454, and the
        field medians were 0.252 and 0.225.
      </P>
      <Figure n={3} caption="NDVI of every paired frame. The two groups overlap, but the forest sits clearly higher.">
        <NdviHistogram />
      </Figure>

      <H3>The paths that looked alive</H3>
      <P>
        One result looked like a bug. Paved trails scored higher than the dormant field. We checked the RAW files and the trails still read high, so it isn’t
        processing. Dark pixels skew a ratio like NDVI, and NDVI in our frames tracks brightness closely (r = −0.85).
      </P>
      <P>
        We tried masking dark pixels and shadows, but path pixels and canopy pixels turned out to have almost identical values, so the mask threw away forest
        along with pavement. We dropped it. It’s a real limit of a single modified camera, and the reason we want a proper calibration target on the next flight.
      </P>

      <H2>Canopy height from one laser</H2>
      <P>
        The LiDAR measures the distance to whatever is under the drone. To turn that into tree height you need to know where the ground is, and we couldn’t use GPS
        altitude for that: it was too noisy.
      </P>
      <Pair
        a="Our first metric compared each reading with the drone’s altitude. It was fooled every time the drone climbed or descended."
        b="What worked was relative: height above a moving 60-second lower envelope of the readings. The ground is the lowest thing you’ve seen recently."
      />
      <P>
        The field flights set the noise floor. Over the field this measure still wandered up to 6.49 m, so anything below that tells us nothing. Only the
        forest flights cleared it: 18 forest samples rose above the floor, and the tallest reached 14.75 m on Forest Flight 1. Across all paired frames, NDVI and
        canopy relief correlate at r = 0.42: greener places tend to be taller.
      </P>
      <Figure n={4} caption="Canopy relief for every LiDAR sample, in the order they were logged. Grey bars are within the noise floor set by the field flights.">
        <ReliefStrip />
      </Figure>

      <H2>Three layers of one forest</H2>
      <P>
        Putting it together, we placed every paired photo on the ground from its GPS position and heading, using the GoPro’s roughly 86° × 68° field of view.
        Simple averaging of overlapping photos blurred everything, so each ground cell takes its pixel from the photo whose centre was closest. The canopy layer
        interpolates the LiDAR relief between flight lines.
      </P>
      <Figure n={5} wide caption="The full-spectrum mosaic, the NDVI mosaic and the LiDAR canopy relief, stacked. Drag to turn it. The tracks and vertical lines are the drone’s path and its LiDAR pulses.">
        <TerrainFigure />
      </Figure>
      <P>
        This map is rough. Placing photos from GPS alone leaves seams of around 5 m, and some areas are clearly misaligned. It’s good enough to see that the
        forest is greener and taller than the field. It isn’t good enough to measure a single tree.
      </P>

      <H2>What’s next</H2>
      <P>
        We’re rebuilding the maps with proper photogrammetry in OpenDroneMap, which matches features between overlapping photos instead of trusting GPS. That
        work covers three sites: this one, a LiDAR test flight over a soccer field the day before, and a ravine forest about 3 km east flown three days later.
        The ravine is the hard one: only 125 of 205 photos aligned over the leafless canopy.
      </P>
      <List
        items={[
          'Fly a calibration card, so NDVI becomes absolute.',
          'Make the logger non-blocking, so LiDAR is recorded at 10 Hz.',
          'Record LiDAR on every flight.',
        ]}
      />
    </Article>
  )
}
