import { Article, Figure, H2, H3, List, P, Pair } from '@/components/article/article'
import { CompareFigure, TracksFigure } from "@/components/article/figures"
import { SiteModel } from "@/components/article/site-model"
import { CleaningBars, FlightStrip, NdviVsRelief } from "@/components/article/charts"

export const metadata = {
  title: 'What the LiDAR and NDVI showed | TensorForest',
  description: 'Five December 2024 survey flights in Oakville: 489 kept aerial frames, 0.385 forest vs 0.231 field NDVI, canopy relief, and 3.7M point OpenDroneMap 3D models.',
  openGraph: {
    title: 'What the LiDAR and NDVI showed | TensorForest',
    description: 'Five December 2024 survey flights in Oakville: 489 kept aerial frames, 0.385 forest vs 0.231 field NDVI, canopy relief, and 3.7M point OpenDroneMap 3D models.',
    images: ['/writing/placed.jpg'],
  },
}

export default function Page() {
  return (
    <Article
      chapter="Part 02 of 04"
      title="What the LiDAR and NDVI showed"
      subtitle="Oakville survey, December 11, 2024"
      team={['Shayaan Azeem', 'Rohanth Marem', 'Arnnav Kudale']}
      lead={<img src="/survey/frame_219_raw.jpg" alt="Full-spectrum aerial frame over the Oakville forest edge and trail junction" className="block aspect-[16/10] w-full object-cover" />}
      overview={
        <>
          On December 11, 2024 we flew prototype 3 five times over an Oakville forest block and the open field next to it. We came back with 973 photos and 592 LiDAR rows. Half the work was throwing away garbage frames, and the other half was checking whether the signal left over was actually real.
        </>
      }
      findings={[
        ['489 / 973', 'Aerial frames kept after filtering'],
        ['0.385 vs 0.231', 'Median forest vs field NDVI'],
        ['r = 0.991', 'JPEG vs linear RAW NDVI'],
        ['3.7M', '3D points rebuilt in OpenDroneMap'],
      ]}
      prev={{ href: '/writing/drone', title: 'How the drone works' }}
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

      <H2>Rebuilding the map in 3D</H2>
      <P>
        Our first map just projected each photo onto the ground from its GPS position and heading. That left seams around 5 m wide and whole patches visibly out of place. So we rebuilt every site in OpenDroneMap, which matches visual features across overlapping photos, works out where each camera actually was, and builds a 3D surface from that instead of trusting raw GPS.
      </P>
      <Figure n={7} wide caption="OpenDroneMap reconstructions of three Oakville sites. Drag to orbit. Switch between the full-spectrum orthophoto, NDVI, satellite imagery draped on the surface, and the raw point cloud. Blue lines are LiDAR pulses from the drone down to where they hit.">
        <SiteModel />
      </Figure>
      <P>
        For this survey it placed 302 of the 456 photos and built 3.7 million surface points over 258 × 191 m. A 3.7 m shift lines its edges up with satellite imagery. One fix mattered a lot: our stills were shot in GoPro’s Linear mode, and early runs that treated the lens as a fisheye bent tree trunks and path edges. Telling it the lens is a plain perspective lens straightened them out.
      </P>
      <Pair
        a="Over open ground, the photo model and the LiDAR agree. They sit a median 1.5 m apart across 61 frames, with r = 0.85."
        b="Over the forest they disagree by about 5 m across 227 frames. In December the photos land on bare branch tops, while the laser slips through to lower branches and the ground."
      />
      <P>
        The other two sites were harder. On December 10 we only had GoPro video, and the GoPro’s GPS froze halfway through, so we geotagged 1-second frames with the flight controller’s GPS instead. OpenDroneMap solved the camera path from 117 of 292 frames but couldn’t build a surface over uniform grass, so that ground comes from the LiDAR. The December 14 ravine forest, about 3 km east, got 144 of 205 photos placed and 2.0 million points, but the LiDAR wasn’t logging that day and nothing lined up with satellite imagery. Treat its heights as rough.
      </P>

      <H2>Next up</H2>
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
