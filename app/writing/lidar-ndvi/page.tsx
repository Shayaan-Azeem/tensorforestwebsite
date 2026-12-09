import { Article, Figure, H2, H3, List, P, Pair } from '@/components/article/article'
import { CompareFigure, TerrainFigure, TracksFigure } from "@/components/article/figures"
import { CleaningBars, FlightStrip, NdviVsRelief } from "@/components/article/charts"

export const metadata = { title: 'What the LiDAR and NDVI showed | TensorForest' }

export default function Page() {
  return (
    <Article
      title="What the LiDAR and NDVI showed"
      subtitle="Oakville survey, December 11, 2024"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<img src="/survey/frame_219_raw.jpg" alt="Full-spectrum aerial frame over the Oakville forest edge and trail junction" className="block aspect-[16/10] w-full object-cover" />}
      overview={
        <>
          On December 11, 2024 we flew prototype 3 five times over an Oakville forest block and the open field next to it. We came back with 973 photos and 592 LiDAR rows. Half the work was throwing away garbage frames, and the other half was checking whether the signal left over was actually real.
        </>
      }
      next={{ href: '/writing/fire', title: 'From fuel map to fire model' }}
    >
      <P>
        We wanted a straight answer to a basic question: can a student-built drone with a modded GoPro and a single-point laser actually separate a forest from a field and measure how tall the trees are? Yes, with several caveats. Most of the work wasn’t flying; it was figuring out which rows in the dataset we could trust.
      </P>

      <H2>Five flights, one control</H2>
      <P>
        We ran three flights over trees (Old Forest, Forest 1, Forest 2) and two over the flat field next door (Field 1, Field 2). Flying the empty field mattered just as much as flying the woods. Because there’s nothing tall out there, the field flights show what our sensors output when the true answer is zero.
      </P>
      <Figure n={1} wide caption="Every logged LiDAR sample, coloured by flight, laid over the photo mosaic. Blocking reads in the Pi logger left several-second gaps between points.">
        <TracksFigure />
      </Figure>

      <H2>Throwing away half the photos</H2>
      <P>
        The GoPro snapped a frame every 1 to 3 seconds from the moment we powered it on, which meant hundreds of photos were just extreme close-ups of grass while the drone sat waiting on the ground. We filtered everything by image sharpness and airborne status.
      </P>
      <Figure n={2} caption="Where every photo and every log row ended up.">
        <CleaningBars />
      </Figure>
      <P>
        Sharpness separated the junk cleanly: real aerial frames scored around 25 and up, while lens-in-the-grass shots sat below 15. On the logger side, 584 of 592 rows survived. Seven were thrown out because the drone was tilted too steeply for a reliable range reading, and one was the sensor’s 180 m error code.
      </P>
      <P>
        Because the GoPro and the Pi don’t share a clock, we lined up their GPS tracks and found the camera was 1 s behind. Shifting it brought photo and log positions to 4.6 m median agreement, and each surviving aerial frame was paired to the nearest LiDAR sample within 10 s.
      </P>

      <H2>Checking the NDVI</H2>
      <P>
        With the IR filter stripped out of the GoPro, healthy vegetation floods the red channel. We compute relative NDVI as (red − blue) / (red + blue). Without a calibration card on the ground, these numbers only work for comparing patches inside the same survey, not against satellite bands.
      </P>
      <Figure n={3} caption="Full-spectrum frame vs relative NDVI. Drag across to compare.">
        <CompareFigure ids={[[253, 'Over the forest'], [219, 'Forest edge'], [123, 'Field and path'], [397, 'Open field']]} />
      </Figure>

      <H3>Do JPEGs ruin the ratio?</H3>
      <Pair
        a="GoPro JPEGs run through tone curves and colour tweaks. Because NDVI is a ratio, any processing that pushes red and blue differently could warp the result."
        b="We shot RAW alongside JPEG and unpacked 102 frames with GoPro’s open-source gpr tool. JPEG NDVI and linear RAW NDVI correlated at r = 0.991."
      />
      <P>
        That settled it: for this camera, the JPEGs are totally usable.
      </P>

      <H3>Forest vs field</H3>
      <P>
        Forest frames hit a median NDVI of 0.385 versus 0.231 over the field, about 1.7× higher. That tracks with December weather in Ontario, where field grass is dormant and frosted. Broken down by flight, the three forest runs came in at 0.326, 0.472, and 0.454; the two field runs landed at 0.252 and 0.225.
      </P>
      <Figure n={4} caption="NDVI of every paired frame, one row per flight. The three forest flights sit clearly to the right of the two field flights.">
        <FlightStrip metric="ndvi" />
      </Figure>

      <H3>Why paved trails looked alive</H3>
      <P>
        One result immediately looked broken: paved trails scored higher NDVI than the dormant grass next to them. We assumed it was a JPEG artifact, checked the RAW files, and saw the exact same thing. It’s real physics. Dark pixels skew a ratio like (red − blue) / (red + blue), and across our dataset NDVI tracks brightness strongly (r = −0.85).
      </P>
      <P>
        We tried masking out dark pixels and shadows to clean it up, then had to scrap the mask. Path pixels and canopy pixels turned out to have almost identical values, so the filter deleted real trees right alongside the pavement. It’s a hard limit of an uncalibrated single-camera mod, and the main reason we want a calibration card on future flights.
      </P>

      <H2>Canopy height from a single laser</H2>
      <P>
        The LiDAR gives distance to whatever is below the drone, not height above the ground. To get tree height you need a ground reference, and GPS altitude was way too noisy to use.
      </P>
      <Pair
        a="Our first try subtracted range from the drone’s logged altitude. Every time the drone climbed or dipped, the fake canopy height jumped with it."
        b="What actually worked was a relative baseline: height above a moving 60-second lower envelope of returns. Basically, treat the lowest surface seen recently as ground."
      />
      <P>
        Here’s where the field flights paid off. Even over flat grass, our canopy-relief metric wandered up to 6.49 m, setting a hard noise floor. Anything below 6.49 m is indistinguishable from drift. Only forest flights cleared it: 18 forest samples rose above the floor, peaking at 14.75 m on Forest Flight 1. Across all paired frames, NDVI and canopy relief correlated at r = 0.42, so taller spots generally read greener too.
      </P>
      <Figure n={5} caption="Canopy relief for every LiDAR sample, by flight. Nothing over the field gets past the floor; only forest samples do.">
        <FlightStrip metric="relief" />
      </Figure>
      <Figure n={6} caption="NDVI against canopy relief for each paired frame. Taller spots tend to read greener, but most of the cloud sits inside the noise floor.">
        <NdviVsRelief />
      </Figure>

      <H2>Stacking the three layers</H2>
      <P>
        To build the map below, we projected every paired photo onto the ground from its GPS coordinate, heading, and the GoPro’s roughly 86° × 68° field of view. Blending overlapping frames turned everything to mush, so we switched to nadir-priority compositing: each ground cell takes its pixel from whichever photo’s centre was closest. The top layer interpolates LiDAR canopy relief between flight lines.
      </P>
      <Figure n={7} wide caption="Full-spectrum mosaic, relative NDVI, and LiDAR canopy relief stacked in 3D. Drag to rotate. White lines are flight tracks; blue drops are LiDAR pulses.">
        <TerrainFigure />
      </Figure>
      <P>
        To be blunt, the mosaic is rough. Placing frames from GPS and heading alone leaves seams around 5 m wide, and parts of it are visibly misaligned. It’s good enough to prove the forest is greener and taller than the field. It’s not good enough to measure a single tree.
      </P>

      <H2>Next up</H2>
      <P>
        We’re rebuilding the orthomosaics properly in OpenDroneMap, which stitches overlapping photos by matching visual features instead of trusting raw GPS. That covers three Oakville sites: a December 10 LiDAR test over a soccer field, this December 11 survey, and a ravine forest about 3 km east flown on December 14. The ravine is the tricky one: only 125 of 205 photos aligned over the bare December canopy.
      </P>
      <List
        items={[
          'Fly a calibration card so NDVI stops being relative.',
          'Make the Raspberry Pi logger non-blocking to hit 10 Hz LiDAR.',
          'Keep the LiDAR logging on every single flight.',
        ]}
      />
    </Article>
  )
}
