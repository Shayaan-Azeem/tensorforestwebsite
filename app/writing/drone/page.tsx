import { Article, Figure, H2, H3, List, Numbers, P, Pair } from '@/components/article/article'
import { CompareFigure, DroneFigure } from '@/components/article/figures'

export const metadata = { title: 'How the drone works — TensorForest' }

export default function Page() {
  return (
    <Article
      title="How the drone works"
      subtitle="Prototype 3, flown December 2024"
      team={['Arnnav Kudale', 'Shayaan Azeem', 'Rohanth Marem']}
      lead={<img src="/drones/v3.png" alt="The third TensorForest prototype" className="block aspect-[16/10] w-full bg-paper object-cover" />}
      overview={
        <>
          This is the third drone we’ve built. It carries a downward LiDAR and a full-spectrum camera, and a Raspberry Pi logs everything against the
          flight controller’s position. Here’s how it’s put together, how the parts talk to each other, and what we’d change after flying it over a forest
          in December.
        </>
      }
      next={{ href: '/writing/lidar-ndvi', title: 'What the LiDAR and NDVI showed' }}
    >
      <P>
        We want to know what’s growing on a piece of land: how green it is, how tall it stands, and where the fuel is. Satellites can tell you some of that,
        but at tens of metres per pixel, and only on clear days. A drone flying at treetop height can see individual crowns, and it can carry a laser that
        measures height directly.
      </P>
      <P>
        Buying a mapping drone that does both costs far more than a student team has. So we built one, three times.
      </P>

      <H2>Three prototypes</H2>
      <P>
        The first prototype made forest risk maps from aerial imagery and vegetation indices. It won first place at the WRO Toronto Regional in the Future
        Innovators category and took us to nationals.
      </P>
      <P>
        The second added autonomous flight and onboard inference, so it could process data while covering bigger areas. We crashed it during testing.
      </P>
      <P>
        The third is the one on this page. We stopped trying to do inference in the air and focused on collecting good data: a camera that sees near-infrared, a
        laser that measures height, and a log that ties both to a position.
      </P>

      <Figure n={1} wide caption="The third prototype, taken apart. Built from photos of the flying airframe; proportions are approximate, not CAD. Click a part to read what it does.">
        <DroneFigure />
      </Figure>

      <H2>The airframe</H2>
      <P>
        The frame is a prebuilt carbon-fibre kit. Stacked plates sandwich the electronics, and the long arms keep the propellers out of the camera’s view. Four
        brushless motors drive long-range tri-blade props, which trade a little top speed for efficiency and smoother footage.
      </P>
      <P>
        Power comes from a 4S LiPo strapped to the top of the frame, which keeps the belly clear for sensors. The first row of the 11 December log reads 14.14 V at
        take-off.
      </P>

      <H2>Two ways of seeing</H2>
      <H3>A camera that sees near-infrared</H3>
      <P>
        Healthy leaves reflect a lot of near-infrared light, which is why vegetation indices like NDVI work. A normal camera has a filter that blocks it. Ours is
        a GoPro HERO7 with a Backbone full-spectrum modification: the filter is gone, so near-infrared leaks into the sensor and every photo comes out magenta.
      </P>
      <P>
        We don’t have a separate near-infrared channel, so the red channel stands in for it, and we compute NDVI as (red − blue) / (red + blue). That gives a
        relative greenness score per pixel. It isn’t calibrated, because we didn’t fly a calibration target, so it’s useful for comparing places within a flight but
        not for comparing against other sensors.
      </P>
      <Figure n={2} caption="One frame from the 11 December survey, as the camera saw it and as NDVI. Drag across the image.">
        <CompareFigure ids={[[219, 'Forest edge'], [253, 'Over the forest'], [123, 'Field and path']]} />
      </Figure>

      <H3>A laser pointed straight down</H3>
      <P>
        Under the frame is a LiDAR rangefinder. It doesn’t scan; it measures one distance, to whatever is directly beneath the drone. Over a field that’s the
        ground. Over a forest it’s often the top of the canopy, so as the drone crosses from one to the other the reading jumps by the height of the trees.
      </P>
      <P>
        Two things make the raw readings messy. When the sensor gets no return it reports 180 m, which is an error code, not a distance; the real maximum on
        our flights was about 37 m. And when the drone tilts, the beam hits the ground at an angle and reads long. We correct for tilt and drop readings taken at
        steep angles.
      </P>

      <H2>Knowing where each reading came from</H2>
      <P>
        A measurement is only useful if you know where it was taken. The flight controller runs ArduPilot, which handles waypoint missions, attitude and
        failsafes, and streams telemetry over MAVLink. A GPS and compass mast gives it position and heading.
      </P>
      <P>
        The camera is a separate device with its own clock and its own GPS, which it writes into each photo. To pair a photo with the LiDAR reading taken at
        the same moment, the two clocks have to agree.
      </P>
      <Pair
        a="The obvious approach was to trust the timestamps. But the GoPro’s clock isn’t synced to anything, and a second of error at flying speed is several metres on the ground."
        b="Instead we lined up the two GPS tracks. Shifting the camera’s track until it matched the drone’s showed the camera clock was 1 s behind."
      />
      <P>
        After that correction, the photo positions and the logged positions agree to a median of 4.6 m. Photos are paired with LiDAR readings within 10 s,
        interpolating across gaps.
      </P>

      <H2>The logger</H2>
      <P>
        A Raspberry Pi sits in the stack and runs a Python script that reads MAVLink and the rangefinder and writes one row per sample: time, position, altitude,
        attitude, battery and LiDAR range. Every map on this site is built from that log.
      </P>
      <P>
        It’s also the weakest part of the drone. The script reads MAVLink with blocking calls, so while it waits for a message it can’t do anything else. In
        flight it logged a sample every 4 to 9 s instead of several per second, and it paused six times between flights. The median gap between rows was 1.37 s.
      </P>
      <Numbers items={[['592', 'rows in the 11 December log'], ['584', 'usable after cleaning'], ['7', 'dropped for tilt'], ['1', 'out of range (the 180 m code)']]} />

      <H2>What we’d change</H2>
      <List
        items={[
          'Make the logger non-blocking, so the LiDAR can be recorded at 10 Hz instead of every few seconds.',
          'Record LiDAR on every flight. Some of our flights only have photos.',
          'Fly a calibration card, so NDVI becomes an absolute number instead of a relative one.',
        ]}
      />
      <P>
        None of these need new hardware. The drone already collects the right things. The next step is collecting more of them, more often, and knowing exactly how
        accurate they are.
      </P>
    </Article>
  )
}
