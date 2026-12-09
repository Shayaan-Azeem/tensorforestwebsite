export type PartKey = 'frame' | 'motors' | 'props' | 'fc' | 'pi' | 'lidar' | 'camera' | 'battery' | 'gps'

export const PARTS: { key: PartKey; name: string; role: string; detail: string }[] = [
  { key: 'camera', name: 'Full-spectrum GoPro HERO7', role: 'Camera', detail: 'Backbone-modded with the IR filter removed, so every photo comes out magenta. We use the red channel as near-infrared to compute relative NDVI. Shot a frame every 1–3 s, 973 total on Dec 11.' },
  { key: 'lidar', name: 'Single-point LiDAR', role: 'Height', detail: 'Not a scanner, just one laser pointed straight down at whatever is under the drone. Tilt-corrected (180 m is its error code; real max was ~37 m). Tallest canopy return reached 14.8 m of relief.' },
  { key: 'gps', name: 'GPS + compass mast', role: 'Position', detail: 'Geotags every LiDAR row. The GoPro had its own clock, so we lined up the two GPS tracks: 1 s offset, 4.6 m median agreement.' },
  { key: 'fc', name: 'Flight controller', role: 'Autonomy', detail: 'Runs ArduPilot for waypoint missions, attitude, and failsafes, and streams telemetry to the Pi over MAVLink.' },
  { key: 'pi', name: 'Raspberry Pi', role: 'Logging', detail: 'Runs getdata.py to log MAVLink telemetry and LiDAR range. Blocking reads throttled it to one row every 4–9 s in flight, which is high on our fix list.' },
  { key: 'battery', name: '4S LiPo battery', role: 'Power', detail: 'Read 14.14 V at takeoff in the Dec 11 log. Strapped on top with an XT60 lead so the belly stays clear for sensors.' },
  { key: 'motors', name: '4× brushless motors', role: 'Propulsion', detail: 'True-X layout, one per arm, sized to haul the camera, LiDAR, and Pi with enough headroom left for wind.' },
  { key: 'props', name: '4× tri-blade props', role: 'Propulsion', detail: 'Long-range tri-blades. Gives up a bit of top speed for better efficiency and less jitter in the frames.' },
  { key: 'frame', name: 'Carbon-fibre frame', role: 'Frame', detail: 'Prebuilt carbon kit. Stacked plates hold the electronics stack, and long arms keep the props out of the camera’s view.' },
]

