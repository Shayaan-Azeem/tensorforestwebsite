export type ArticleMeta = {
  num: string
  slug: string
  title: string
  sub: string
  stat: string
  blurb: string
  img: string
}

export const ARTICLES: readonly ArticleMeta[] = [
  {
    num: '01',
    slug: 'drone',
    title: 'How the drone works',
    sub: 'Prototype 3, flown December 2024',
    stat: '584 usable LiDAR rows · 1 s GPS clock sync',
    blurb: 'A prebuilt carbon quad, a full spectrum GoPro, a single point LiDAR, and a Python logger that ran slower than we wanted.',
    img: '/drones/v3.png',
  },
  {
    num: '02',
    slug: 'lidar-ndvi',
    title: 'What the LiDAR and NDVI showed',
    sub: 'Oakville survey, December 11, 2024',
    stat: '489 kept frames · 0.385 forest vs 0.231 field NDVI · 3.7M 3D points',
    blurb: 'Five flights over an Oakville forest and the field beside it: 973 photos shot, 489 worth keeping, OpenDroneMap 3D models, and a strange result on paved trails.',
    img: '/writing/placed.jpg',
  },
  {
    num: '03',
    slug: 'fire',
    title: 'From fuel map to fire model',
    sub: 'Illustrative model on the December survey',
    stat: '184 × 179 fuel grid · grass vs forest spread',
    blurb: 'Turning our Oakville flight footprints into a two class fuel grid, running a wind driven cellular automaton on it, and listing everything it leaves out.',
    img: '/writing/fire.jpg',
  },
  {
    num: '04',
    slug: 'soil-carbon',
    title: 'Predicting peatland carbon from space',
    sub: 'Terraformer · 2,791 sites across Canada',
    stat: '0.62 pixel R² · 0.70 tile R² on held out 3° blocks',
    blurb: 'Training a 5.2M parameter U-Net and transformer model on Landsat and elevation to estimate underground carbon, tested only on regions it had never seen.',
    img: '/writing/soil.jpg',
  },
] as const
