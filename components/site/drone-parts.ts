export type PartKey = 'frame' | 'motors' | 'props' | 'fc' | 'pi' | 'lidar' | 'camera' | 'battery' | 'gps'

export const PARTS: { key: PartKey; name: string; role: string; detail: string }[] = [
  { key: 'camera', name: 'Full-spectrum GoPro HERO7', role: 'Imaging', detail: 'Backbone-modded so the sensor sees near-infrared. The red channel stands in for NIR, giving NDVI from every still. A frame every 1–3 s; 973 shot on 11 Dec.' },
  { key: 'lidar', name: 'LiDAR rangefinder', role: 'Sensing', detail: 'Points straight down and logs range to the first return beneath the drone. Tilt-corrected; 180 m is its out-of-range code. Forest returns reached 14.8 m of canopy relief.' },
  { key: 'gps', name: 'GPS + compass mast', role: 'Positioning', detail: 'Geotags every LiDAR sample. The camera clock was aligned to it by matching GPS tracks: 1 s offset, 4.6 m median agreement.' },
  { key: 'fc', name: 'Flight controller', role: 'Autonomy', detail: 'Runs ArduPilot for waypoint missions, attitude and failsafes, and streams telemetry over MAVLink.' },
  { key: 'pi', name: 'Raspberry Pi companion', role: 'Compute', detail: 'Reads MAVLink and the rangefinder and writes the flight log that every map on this page is built from.' },
  { key: 'battery', name: '4S LiPo pack', role: 'Power', detail: '14.1 V at take-off in the 11 Dec log. XT60 lead, strapped on top to keep the belly clear for sensors.' },
  { key: 'motors', name: 'Brushless motors ×4', role: 'Propulsion', detail: 'One per arm on a true-X layout, sized to lift the camera, LiDAR and compute payload with headroom for wind.' },
  { key: 'props', name: 'Tri-blade props ×4', role: 'Propulsion', detail: 'Long-range tri-blades trade a little top speed for efficiency and smoother footage.' },
  { key: 'frame', name: 'Carbon-fibre frame', role: 'Structure', detail: 'Lightweight prebuilt carbon kit. Stacked plates sandwich the electronics; long arms keep props out of the camera view.' },
]

