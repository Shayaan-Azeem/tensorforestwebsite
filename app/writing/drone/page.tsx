import { Article, Figure, H2, H3, List, Numbers, P, Pair } from '@/components/article/article'
import { CompareFigure, DroneFigure } from '@/components/article/figures'
import { DataFlow } from "@/components/article/charts"

export const metadata = {
  title: 'How the drone works | TensorForest',
  description: 'Prototype 3 hardware architecture: a prebuilt carbon quad, full spectrum GoPro HERO7, downward single point LiDAR, and Raspberry Pi logger.',
  openGraph: {
    title: 'How the drone works | TensorForest',
    description: 'Prototype 3 hardware architecture: a prebuilt carbon quad, full spectrum GoPro HERO7, downward single point LiDAR, and Raspberry Pi logger.',
    images: ['/drones/v3.png'],
  },
}

export default function Page() {
  return (
    <Article
      chapter="Part 01 of 04"
      title="How the drone works"
      subtitle="Prototype 3, flown December 2024"
      team={['Shayaan Azeem', 'Rohanth Marem', 'Arnnav Kudale']}
      lead={<img src="/drones/v3.png" alt="TensorForest prototype 3 quadcopter" className="block aspect-[16/10] w-full bg-paper object-cover" />}
      overview={
        <>
          Prototype 3 is the third drone we built. It carries a single point downward LiDAR and a modified full spectrum GoPro, with a Raspberry Pi logging sensor readings against ArduPilot telemetry. Here’s how the hardware fits together, why we dropped onboard ML after crashing prototype 2, and what we’d fix next.
        </>
      }
      findings={[
        ['3', 'Hardware prototypes built'],
        ['584 / 592', 'Usable LiDAR log rows'],
        ['1 s', 'GPS track clock offset'],
        ['4.6 m', 'Median camera to log agreement'],
      ]}
      next={{ href: '/writing/lidar-ndvi', title: 'What the LiDAR and NDVI showed' }}
    >
      <P>
        UNEP projects extreme wildfires rising 14% by 2030, 30% by 2050, and 50% by 2100. Preventing them takes decent, recent data on what’s actually growing on the ground: how healthy the vegetation is, how tall the canopy stands, and where the fuel sits.
      </P>
      <P>
        Satellites only get you tens of metres per pixel, and only on clear days. Manual surveys are slow. High-end wildfire monitoring drones solve both, except they cost $25,000 or more, which is way outside a high school budget. So we built our own. Three times.
      </P>

      <H2>Three prototypes</H2>
      <P>
        Prototype 1 pulled vegetation indices out of aerial imagery to build rough forest risk maps. That one worked well enough to win 1st place at the WRO Toronto Regional (Future Innovators) and get us to nationals.
      </P>
      <P>
        For prototype 2, we got ambitious and added autonomous flight plus onboard inference so the drone could process data in real time over bigger areas. Then we crashed it during testing.
      </P>
      <P>
        Prototype 3 is the one below. We stopped trying to run models in midair and focused on just collecting good data: a camera that sees near-infrared, a laser pointed straight down, and a flight log that ties both to a GPS coordinate.
      </P>

      <Figure n={1} wide caption="Prototype 3, exploded. Modelled from photos of the flying airframe, so proportions are approximate, not CAD. Click any part to see what it does.">
        <DroneFigure />
      </Figure>

      <H2>The airframe</H2>
      <P>
        We didn’t reinvent the airframe. It’s a prebuilt carbon-fibre kit where stacked plates sandwich the electronics and long arms keep the props out of the camera’s view. Four brushless motors spin long-range tri-blade props, trading a bit of top speed for better efficiency and less vibration in the photos.
      </P>
      <P>
        A 4S LiPo sits strapped to the top plate so the belly stays completely clear for the camera and LiDAR. The first row of our December 11 log reads 14.14 V at takeoff.
      </P>

      <H2>Two sensors, two jobs</H2>
      <H3>A GoPro that sees near-infrared</H3>
      <P>
        Healthy leaves bounce back a lot of near-infrared light, which is how indices like NDVI tell live foliage from dry grass. Normal cameras put an infrared-blocking filter over the sensor so photos look normal to human eyes. Ours is a GoPro HERO7 with a Backbone full-spectrum mod: the filter is gone, near-infrared floods the sensor, and every frame comes out loud magenta.
      </P>
      <P>
        Since there’s no separate NIR band, the red channel stands in for it and we compute NDVI as (red − blue) / (red + blue). We didn’t fly a calibration card, so the score is strictly relative. It’s fine for comparing forest against field inside the same flight, not for comparing directly against a satellite or another camera.
      </P>
      <Figure n={2} caption="One frame from the December 11 survey, raw full-spectrum on the left and relative NDVI on the right. Drag the slider.">
        <CompareFigure ids={[[219, 'Forest edge'], [253, 'Over the forest'], [123, 'Field and path']]} />
      </Figure>

      <H3>One laser pointed straight down</H3>
      <P>
        Mounted under the belly is a single-point LiDAR rangefinder. It doesn’t scan a swath; it just measures the distance to whatever is directly underneath the drone. Over an open field, that’s the ground. Over trees, it’s usually the top of the canopy, so the range drops by the height of the trees as you cross the forest edge.
      </P>
      <P>
        Two quirks make raw readings noisy. When the sensor misses a return, it outputs 180 m, which is an error code rather than an altitude (the real max on our flights was about 37 m). And whenever the drone pitches or rolls, the laser hits the ground at an angle and reads long. We correct for tilt using the flight controller’s attitude and drop steep angles altogether.
      </P>

      <H2>Syncing the camera to the drone</H2>
      <P>
        An ArduPilot flight controller handles waypoint missions, attitude, and failsafes, streaming telemetry over MAVLink with position and heading from a GPS and compass mast.
      </P>
      <P>
        The GoPro is completely separate, with its own clock and its own GPS written into each photo. To pair every image with the LiDAR shot fired at the same moment, the two clocks have to line up.
      </P>
      <Pair
        a="The tempting shortcut was just trusting both timestamps. Problem is, the GoPro’s clock isn’t synced to anything, and being off by even one second at flying speed puts a photo several metres in the wrong spot."
        b="Instead we lined up the two GPS tracks against each other. Shifting the camera track until it matched the drone’s showed the GoPro clock was 1 s behind."
      />
      <P>
        Once we shifted that second out, the camera and flight-log positions agreed to a median of 4.6 m. Each photo was then paired with the closest LiDAR reading within 10 s, interpolating across gaps.
      </P>
      <Figure n={3} caption="What each part of the drone records, and how the photos and the log get joined after landing.">
        <DataFlow />
      </Figure>

      <H2>The logger (our biggest bottleneck)</H2>
      <P>
        A Raspberry Pi in the stack runs a Python script called getdata.py. It reads MAVLink and the rangefinder and writes one row per sample: time, position, altitude, attitude, battery voltage, and LiDAR range. Every map on this site comes out of that file.
      </P>
      <P>
        Honestly, it’s the weakest link on the whole drone. The script uses blocking MAVLink reads, so while it waits on one packet it stops doing anything else. Instead of logging several times a second, it dropped to one row every 4 to 9 s in flight (median gap 1.37 s) and paused six times between flights.
      </P>
      <Numbers items={[['592', 'total rows in the Dec 11 log'], ['584', 'usable after cleaning'], ['7', 'dropped for steep tilt'], ['1', 'out of range (180 m error code)']]} />

      <H2>What we’d fix next</H2>
      <List
        items={[
          'Rewrite getdata.py to be non-blocking so the LiDAR logs at 10 Hz instead of every few seconds.',
          'Run the LiDAR logger on every flight. A few of our test runs only came back with photos.',
          'Fly a calibration card on the ground so NDVI becomes an absolute measurement instead of a relative one.',
        ]}
      />
      <P>
        None of these require buying new hardware. Prototype 3 already carries the right sensors. The next step is just logging them faster, more reliably, and with a real calibration target.
      </P>
    </Article>
  )
}
