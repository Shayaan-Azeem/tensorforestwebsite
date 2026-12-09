export const ARTICLES = [
  { slug: 'drone', title: 'How the drone works', sub: 'Prototype 3, flown December 2024', blurb: 'A prebuilt carbon quad, a full-spectrum GoPro, a single-point LiDAR, and a Python logger that ran slower than we wanted.', img: '/drones/v3.png' },
  { slug: 'lidar-ndvi', title: 'What the LiDAR and NDVI showed', sub: 'Oakville survey, December 11, 2024', blurb: 'Five flights over an Oakville forest and the field beside it: 973 photos shot, 489 worth keeping, and a weird result on paved trails.', img: '/writing/placed.jpg' },
  { slug: 'fire', title: 'From fuel map to fire model', sub: 'An illustrative model on the December survey', blurb: 'Turning our Oakville flight footprints into a two-class fuel grid, running a cellular automaton on it, and listing everything it leaves out.', img: '/writing/fire.jpg' },
  { slug: 'soil-carbon', title: 'Predicting peatland carbon from space', sub: 'Terraformer · 2,791 sites across Canada', blurb: 'Training a U-Net + transformer model on Landsat and elevation to estimate underground carbon, tested only on regions it had never seen.', img: '/writing/soil.jpg' },
] as const
