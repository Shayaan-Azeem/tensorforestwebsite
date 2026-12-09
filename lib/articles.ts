export const ARTICLES = [
  { slug: 'drone', title: 'How the drone works', sub: 'Prototype 3, flown December 2024', blurb: 'A carbon quad with a downward LiDAR, a full-spectrum camera and a Raspberry Pi that logs it all, and what we’d change.', img: '/drones/v3.png' },
  { slug: 'lidar-ndvi', title: 'What the LiDAR and NDVI showed', sub: 'Survey flown 11 December 2024', blurb: 'Five flights over an Oakville forest and the field beside it: what survived cleaning, and what it says about the forest.', img: '/writing/placed.jpg' },
  { slug: 'fire', title: 'From vegetation map to fire model', sub: 'A teaching model on the survey', blurb: 'Turning the survey into fuel classes, letting a fire loose on them, and everything the model leaves out.', img: '/writing/fire.jpg' },
  { slug: 'soil-carbon', title: 'Predicting peatland carbon from space', sub: '2,791 sites across Canada', blurb: 'A model for how much soil carbon sits under Canada’s peatlands, tested only on regions it never saw.', img: '/writing/soil.jpg' },
] as const
