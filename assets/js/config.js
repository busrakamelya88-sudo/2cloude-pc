export const CONFIG = {
  worldSize: 4000,
  cellSize: 200,
  renderDistance: 1200,
  fixedTimeStep: 1 / 60,
  maxSubSteps: 4,
  gravity: -15.8,
  turf: {
    asphalt: 0.95,
    wetAsphalt: 0.65,
    gravel: 0.55,
    sand: 0.35,
    grass: 0.45,
    snow: 0.25,
    mud: 0.30
  }
};

export const VEHICLES = [
  { id: 'bmw_m3', name: 'BMW M3 G80', make: 'BMW', class: 'Sports Coupe', drivetrain: 'AWD', mass: 1745, power: 480, torque: 550, topSpeed: 290, acceleration: 3.9, price: 75000, color: 0x1a237e },
  { id: 'bmw_m4', name: 'BMW M4 CSL', make: 'BMW', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1625, power: 543, torque: 650, topSpeed: 310, acceleration: 3.7, price: 140000, color: 0xff0000 },
  { id: 'bmw_m5', name: 'BMW M5', make: 'BMW', class: 'Super Sedan', drivetrain: 'AWD', mass: 1930, power: 625, torque: 750, topSpeed: 305, acceleration: 3.4, price: 110000, color: 0x8d6e63 },
  { id: 'bmw_m8', name: 'BMW M8 Competition', make: 'BMW', class: 'Grand Tourer', drivetrain: 'AWD', mass: 1890, power: 625, torque: 750, topSpeed: 305, acceleration: 3.2, price: 140000, color: 0x212121 },
  { id: 'mercedes_amg_gt', name: 'Mercedes-AMG GT', make: 'Mercedes-Benz', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1630, power: 577, torque: 700, topSpeed: 318, acceleration: 3.7, price: 120000, color: 0xff0000 },
  { id: 'mercedes_c63', name: 'AMG C63', make: 'Mercedes-Benz', class: 'Performance Sedan', drivetrain: 'AWD', mass: 1800, power: 469, torque: 650, topSpeed: 250, acceleration: 3.8, price: 78000, color: 0xffffff },
  { id: 'mercedes_amg_one', name: 'Mercedes-AMG One', make: 'Mercedes-Benz', class: 'Hypercar', drivetrain: 'AWD', mass: 1550, power: 1063, torque: 980, topSpeed: 352, acceleration: 2.9, price: 2700000, color: 0xff0000 },
  { id: 'mercedes_g63', name: 'G63 AMG', make: 'Mercedes-Benz', class: 'SUV', drivetrain: 'AWD', mass: 2530, power: 577, torque: 850, topSpeed: 220, acceleration: 4.5, price: 160000, color: 0x3e2723 },
  { id: 'porsche_911_gt3', name: '911 GT3 RS', make: 'Porsche', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1450, power: 518, torque: 465, topSpeed: 296, acceleration: 3.2, price: 180000, color: 0xff0000 },
  { id: 'porsche_911_turbo', name: '911 Turbo S', make: 'Porsche', class: 'Sports Coupe', drivetrain: 'AWD', mass: 1640, power: 640, torque: 800, topSpeed: 330, acceleration: 2.7, price: 205000, color: 0xffffff },
  { id: 'porsche_taycan', name: 'Taycan Turbo GT', make: 'Porsche', class: 'Electric Sedan', drivetrain: 'AWD', mass: 2200, power: 761, torque: 1050, topSpeed: 290, acceleration: 2.2, price: 230000, color: 0x1a237e },
  { id: 'lamborghini_svj', name: 'Aventador SVJ', make: 'Lamborghini', class: 'Supercar', drivetrain: 'AWD', mass: 1525, power: 759, torque: 720, topSpeed: 350, acceleration: 2.8, price: 515000, color: 0xff9800 },
  { id: 'lamborghini_sto', name: 'Huracan STO', make: 'Lamborghini', class: 'Supercar', drivetrain: 'RWD', mass: 1339, power: 640, torque: 565, topSpeed: 310, acceleration: 3.0, price: 300000, color: 0xff0000 },
  { id: 'lamborghini_revuelto', name: 'Revuelto', make: 'Lamborghini', class: 'Hypercar', drivetrain: 'AWD', mass: 1780, power: 1001, torque: 725, topSpeed: 350, acceleration: 2.5, price: 600000, color: 0xff0000 },
  { id: 'lamborghini_urus', name: 'Urus', make: 'Lamborghini', class: 'SUV', drivetrain: 'AWD', mass: 2200, power: 641, torque: 850, topSpeed: 305, acceleration: 3.3, price: 230000, color: 0x111111 },
  { id: 'ferrari_488', name: '488 Pista', make: 'Ferrari', class: 'Supercar', drivetrain: 'RWD', mass: 1280, power: 711, torque: 568, topSpeed: 340, acceleration: 2.85, price: 330000, color: 0xff0000 },
  { id: 'ferrari_f8', name: 'F8 Tributo', make: 'Ferrari', class: 'Supercar', drivetrain: 'RWD', mass: 1335, power: 710, torque: 568, topSpeed: 340, acceleration: 2.9, price: 275000, color: 0xff0000 },
  { id: 'ferrari_sf90', name: 'SF90 Stradale', make: 'Ferrari', class: 'Hypercar', drivetrain: 'AWD', mass: 1570, power: 986, torque: 800, topSpeed: 340, acceleration: 2.5, price: 625000, color: 0xff0000 },
  { id: 'ferrari_296', name: '296 GTB', make: 'Ferrari', class: 'Supercar', drivetrain: 'RWD', mass: 1470, power: 819, torque: 546, topSpeed: 330, acceleration: 2.9, price: 325000, color: 0xff0000 },
  { id: 'mclaren_720s', name: '720S', make: 'McLaren', class: 'Supercar', drivetrain: 'RWD', mass: 1385, power: 710, torque: 770, topSpeed: 341, acceleration: 2.9, price: 285000, color: 0xffab00 },
  { id: 'mclaren_765lt', name: '765LT', make: 'McLaren', class: 'Supercar', drivetrain: 'RWD', mass: 1339, power: 755, torque: 800, topSpeed: 330, acceleration: 2.7, price: 360000, color: 0xffab00 },
  { id: 'mclaren_artura', name: 'Artura', make: 'McLaren', class: 'Supercar', drivetrain: 'AWD', mass: 1498, power: 671, torque: 720, topSpeed: 330, acceleration: 3.0, price: 230000, color: 0xffab00 },
  { id: 'mclaren_p1', name: 'P1', make: 'McLaren', class: 'Hypercar', drivetrain: 'AWD', mass: 1390, power: 903, torque: 900, topSpeed: 350, acceleration: 2.7, price: 1150000, color: 0xff0000 },
  { id: 'nissan_gtr', name: 'GT-R R35', make: 'Nissan', class: 'Supercar', drivetrain: 'AWD', mass: 1740, power: 565, torque: 633, topSpeed: 315, acceleration: 2.9, price: 110000, color: 0xff4500 },
  { id: 'nissan_silvia', name: 'Silvia S15', make: 'Nissan', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1250, power: 247, torque: 266, topSpeed: 240, acceleration: 6.4, price: 28000, color: 0x000000 },
  { id: 'nissan_370z', name: '370Z', make: 'Nissan', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1470, power: 332, torque: 270, topSpeed: 250, acceleration: 5.0, price: 35000, color: 0xff9800 },
  { id: 'toyota_supra', name: 'Supra MK5', make: 'Toyota', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1530, power: 382, torque: 500, topSpeed: 250, acceleration: 4.1, price: 52000, color: 0xff0000 },
  { id: 'toyota_gr86', name: 'GR86', make: 'Toyota', class: 'Sports Coupe', drivetrain: 'RWD', mass: 1260, power: 228, torque: 250, topSpeed: 226, acceleration: 6.3, price: 28000, color: 0x827717 },
  { id: 'toyota_landcruiser', name: 'Land Cruiser', make: 'Toyota', class: 'SUV', drivetrain: '4WD', mass: 2400, power: 305, torque: 500, topSpeed: 180, acceleration: 8.6, price: 55000, color: 0x4e342e },
  { id: 'ford_mustang', name: 'Mustang GT', make: 'Ford', class: 'Muscle', drivetrain: 'RWD', mass: 1720, power: 460, torque: 556, topSpeed: 250, acceleration: 4.3, price: 42000, color: 0xdd2c00 },
  { id: 'ford_shelby', name: 'Mustang Shelby GT500', make: 'Ford', class: 'Muscle', drivetrain: 'RWD', mass: 1930, power: 760, torque: 847, topSpeed: 290, acceleration: 3.5, price: 72000, color: 0xffffff },
  { id: 'ford_gt', name: 'Ford GT', make: 'Ford', class: 'Supercar', drivetrain: 'RWD', mass: 1385, power: 647, torque: 550, topSpeed: 348, acceleration: 3.0, price: 500000, color: 0x0066cc },
  { id: 'ford_raptor', name: 'F-150 Raptor', make: 'Ford', class: 'Truck', drivetrain: '4WD', mass: 2500, power: 450, torque: 691, topSpeed: 170, acceleration: 5.1, price: 65000, color: 0xffeb3b },
  { id: 'chevy_corvette', name: 'Corvette C8', make: 'Chevrolet', class: 'Supercar', drivetrain: 'RWD', mass: 1530, power: 490, torque: 637, topSpeed: 312, acceleration: 2.9, price: 60000, color: 0xff0000 },
  { id: 'chevy_camaro', name: 'Camaro ZL1', make: 'Chevrolet', class: 'Muscle', drivetrain: 'RWD', mass: 1760, power: 650, torque: 881, topSpeed: 200, acceleration: 3.8, price: 62000, color: 0xff0000 },
  { id: 'dodge_challenger', name: 'Challenger Hellcat', make: 'Dodge', class: 'Muscle', drivetrain: 'RWD', mass: 1950, power: 717, torque: 881, topSpeed: 202, acceleration: 3.6, price: 65000, color: 0x880e4f },
  { id: 'audi_r8', name: 'Audi R8', make: 'Audi', class: 'Supercar', drivetrain: 'AWD', mass: 1640, power: 562, torque: 550, topSpeed: 330, acceleration: 3.4, price: 145000, color: 0x212121 },
  { id: 'audi_rs6', name: 'Audi RS6', make: 'Audi', class: 'Performance Wagon', drivetrain: 'AWD', mass: 2090, power: 591, torque: 800, topSpeed: 305, acceleration: 3.6, price: 115000, color: 0x212121 },
  { id: 'koenigsegg_jesko', name: 'Jesko', make: 'Koenigsegg', class: 'Hypercar', drivetrain: 'RWD', mass: 1420, power: 1280, torque: 1000, topSpeed: 480, acceleration: 2.5, price: 3000000, color: 0xffffff },
  { id: 'bugatti_chiron', name: 'Chiron', make: 'Bugatti', class: 'Hypercar', drivetrain: 'AWD', mass: 1995, power: 1479, torque: 1600, topSpeed: 420, acceleration: 2.4, price: 3000000, color: 0xff0000 },
  { id: 'subaru_wrx', name: 'WRX STI', make: 'Subaru', class: 'Sports Sedan', drivetrain: 'AWD', mass: 1530, power: 310, torque: 407, topSpeed: 255, acceleration: 5.2, price: 40000, color: 0x00897b },
  { id: 'mitsubishi_evo', name: 'Lancer Evolution', make: 'Mitsubishi', class: 'Sports Sedan', drivetrain: 'AWD', mass: 1460, power: 287, torque: 407, topSpeed: 250, acceleration: 5.4, price: 38000, color: 0xffab00 }
];

/* -------------------------------------------------------------------------- */
/* Per-vehicle visual style definitions                                       */
/* These drive the procedural body shape, grille, headlight and wheel style   */
/* so each model is visually distinct — no two cars share the same mesh.      */
/* -------------------------------------------------------------------------- */
export const VEHICLE_STYLES = {
  // ---------- BMW ----------
  bmw_m3: { body: 'coupe', grille: 'kidney', headlight: 'slim', rim: 'vspoke', brake: 'large', spoiler: 'lip', metallic: true },
  bmw_m4: { body: 'coupe', grille: 'kidney', headlight: 'slim', rim: 'vspoke', brake: 'large', spoiler: 'duckbill', metallic: true },
  bmw_m5: { body: 'sedan', grille: 'kidney', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'none', metallic: true },
  bmw_m8: { body: 'coupe', grille: 'kidney', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  // ---------- Mercedes ----------
  mercedes_amg_gt: { body: 'coupe', grille: 'panamericana', headlight: 'narrow', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  mercedes_c63: { body: 'sedan', grille: 'panamericana', headlight: 'narrow', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  mercedes_amg_one: { body: 'hypercar', grille: 'open', headlight: 'slit', rim: 'f1', brake: 'huge', spoiler: 'wing', metallic: true },
  mercedes_g63: { body: 'suv', grille: 'boxy', headlight: 'round', rim: 'multispoke', brake: 'large', spoiler: 'none', metallic: false },
  // ---------- Porsche ----------
  porsche_911_gt3: { body: 'coupe', grille: 'airintake', headlight: 'round', rim: 'centernut', brake: 'large', spoiler: 'swan', metallic: true },
  porsche_911_turbo: { body: 'coupe', grille: 'airintake', headlight: 'round', rim: 'centernut', brake: 'large', spoiler: 'widebody', metallic: true },
  porsche_taycan: { body: 'sedan', grille: 'closed', headlight: 'ledbar', rim: 'aero', brake: 'large', spoiler: 'lip', metallic: true },
  // ---------- Lamborghini ----------
  lamborghini_svj: { body: 'supercar', grille: 'hex', headlight: 'y', rim: 'multispoke', brake: 'huge', spoiler: 'wing', metallic: true },
  lamborghini_sto: { body: 'supercar', grille: 'hex', headlight: 'y', rim: 'multispoke', brake: 'huge', spoiler: 'lip', metallic: true },
  lamborghini_revuelto: { body: 'hypercar', grille: 'hex', headlight: 'y', rim: 'multispoke', brake: 'huge', spoiler: 'wing', metallic: true },
  lamborghini_urus: { body: 'suv', grille: 'hex', headlight: 'y', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  // ---------- Ferrari ----------
  ferrari_488: { body: 'supercar', grille: 'airintake', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  ferrari_f8: { body: 'supercar', grille: 'airintake', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  ferrari_sf90: { body: 'hypercar', grille: 'closed', headlight: 'slim', rim: 'multispoke', brake: 'huge', spoiler: 'lip', metallic: true },
  ferrari_296: { body: 'supercar', grille: 'closed', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  // ---------- McLaren ----------
  mclaren_720s: { body: 'supercar', grille: 'doorintake', headlight: 'slit', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  mclaren_765lt: { body: 'supercar', grille: 'doorintake', headlight: 'slit', rim: 'multispoke', brake: 'large', spoiler: 'wing', metallic: true },
  mclaren_artura: { body: 'supercar', grille: 'doorintake', headlight: 'slit', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  mclaren_p1: { body: 'hypercar', grille: 'doorintake', headlight: 'slit', rim: 'multispoke', brake: 'huge', spoiler: 'wing', metallic: true },
  // ---------- Nissan ----------
  nissan_gtr: { body: 'supercar', grille: 'vmotion', headlight: 'boomerang', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  nissan_silvia: { body: 'coupe', grille: 'vmotion', headlight: 'popups', rim: 'multispoke', brake: 'std', spoiler: 'lip', metallic: false },
  nissan_370z: { body: 'coupe', grille: 'vmotion', headlight: 'round', rim: 'multispoke', brake: 'std', spoiler: 'lip', metallic: true },
  // ---------- Toyota ----------
  toyota_supra: { body: 'coupe', grille: 'mesh', headlight: 'boomerang', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  toyota_gr86: { body: 'coupe', grille: 'mesh', headlight: 'slim', rim: 'multispoke', brake: 'std', spoiler: 'lip', metallic: false },
  toyota_landcruiser: { body: 'suv', grille: 'mesh', headlight: 'round', rim: 'steel', brake: 'std', spoiler: 'none', metallic: false },
  // ---------- Ford ----------
  ford_mustang: { body: 'muscle', grille: 'pony', headlight: 'tribar', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  ford_shelby: { body: 'muscle', grille: 'pony', headlight: 'tribar', rim: 'multispoke', brake: 'huge', spoiler: 'wing', metallic: true },
  ford_gt: { body: 'supercar', grille: 'pony', headlight: 'slit', rim: 'multispoke', brake: 'huge', spoiler: 'lip', metallic: true },
  ford_raptor: { body: 'truck', grille: 'pony', headlight: 'ledbar', rim: 'steel', brake: 'large', spoiler: 'none', metallic: false },
  // ---------- Chevrolet ----------
  chevy_corvette: { body: 'supercar', grille: 'mesh', headlight: 'round', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  chevy_camaro: { body: 'muscle', grille: 'mesh', headlight: 'slit', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  // ---------- Additional ----------
  dodge_challenger: { body: 'muscle', grille: 'crosshair', headlight: 'round', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  audi_r8: { body: 'supercar', grille: 'singleframe', headlight: 'ledbar', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  audi_rs6: { body: 'wagon', grille: 'singleframe', headlight: 'ledbar', rim: 'multispoke', brake: 'large', spoiler: 'lip', metallic: true },
  koenigsegg_jesko: { body: 'hypercar', grille: 'open', headlight: 'slit', rim: 'aero', brake: 'huge', spoiler: 'wing', metallic: true },
  bugatti_chiron: { body: 'hypercar', grille: 'horseshoe', headlight: 'slit', rim: 'multispoke', brake: 'huge', spoiler: 'wing', metallic: true },
  subaru_wrx: { body: 'sedan', grille: 'hex', headlight: 'slim', rim: 'multispoke', brake: 'large', spoiler: 'wing', metallic: false },
  mitsubishi_evo: { body: 'sedan', grille: 'hex', headlight: 'round', rim: 'multispoke', brake: 'large', spoiler: 'wing', metallic: false }
};

/* -------------------------------------------------------------------------- */
/* Per-vehicle physics tuning — makes each car drive distinctly               */
/* -------------------------------------------------------------------------- */
export const VEHICLE_PHYSICS = {
  bmw_m3: { suspension: 38, damping: 5.0, antiRoll: 1.1, weightBias: 0.52 },
  bmw_m4: { suspension: 40, damping: 5.2, antiRoll: 1.15, weightBias: 0.50 },
  bmw_m5: { suspension: 32, damping: 4.5, antiRoll: 0.95, weightBias: 0.55 },
  bmw_m8: { suspension: 34, damping: 4.8, antiRoll: 1.0, weightBias: 0.53 },
  mercedes_amg_gt: { suspension: 36, damping: 5.0, antiRoll: 1.1, weightBias: 0.48 },
  mercedes_c63: { suspension: 34, damping: 4.8, antiRoll: 1.05, weightBias: 0.54 },
  mercedes_amg_one: { suspension: 55, damping: 7.0, antiRoll: 1.4, weightBias: 0.45 },
  mercedes_g63: { suspension: 22, damping: 3.5, antiRoll: 0.7, weightBias: 0.60 },
  porsche_911_gt3: { suspension: 42, damping: 5.5, antiRoll: 1.2, weightBias: 0.39 },
  porsche_911_turbo: { suspension: 38, damping: 5.2, antiRoll: 1.15, weightBias: 0.42 },
  porsche_taycan: { suspension: 36, damping: 5.0, antiRoll: 1.1, weightBias: 0.47 },
  lamborghini_svj: { suspension: 44, damping: 5.8, antiRoll: 1.25, weightBias: 0.42 },
  lamborghini_sto: { suspension: 42, damping: 5.6, antiRoll: 1.2, weightBias: 0.40 },
  lamborghini_revuelto: { suspension: 46, damping: 6.0, antiRoll: 1.3, weightBias: 0.44 },
  lamborghini_urus: { suspension: 28, damping: 4.0, antiRoll: 0.85, weightBias: 0.58 },
  ferrari_488: { suspension: 40, damping: 5.4, antiRoll: 1.18, weightBias: 0.41 },
  ferrari_f8: { suspension: 40, damping: 5.4, antiRoll: 1.18, weightBias: 0.41 },
  ferrari_sf90: { suspension: 44, damping: 5.8, antiRoll: 1.25, weightBias: 0.43 },
  ferrari_296: { suspension: 42, damping: 5.6, antiRoll: 1.2, weightBias: 0.42 },
  mclaren_720s: { suspension: 42, damping: 5.6, antiRoll: 1.22, weightBias: 0.39 },
  mclaren_765lt: { suspension: 44, damping: 5.8, antiRoll: 1.25, weightBias: 0.38 },
  mclaren_artura: { suspension: 42, damping: 5.6, antiRoll: 1.22, weightBias: 0.39 },
  mclaren_p1: { suspension: 46, damping: 6.0, antiRoll: 1.3, weightBias: 0.40 },
  nissan_gtr: { suspension: 38, damping: 5.2, antiRoll: 1.15, weightBias: 0.52 },
  nissan_silvia: { suspension: 30, damping: 4.2, antiRoll: 0.9, weightBias: 0.55 },
  nissan_370z: { suspension: 32, damping: 4.4, antiRoll: 0.95, weightBias: 0.54 },
  toyota_supra: { suspension: 34, damping: 4.6, antiRoll: 1.0, weightBias: 0.52 },
  toyota_gr86: { suspension: 28, damping: 4.0, antiRoll: 0.85, weightBias: 0.53 },
  toyota_landcruiser: { suspension: 20, damping: 3.2, antiRoll: 0.65, weightBias: 0.62 },
  ford_mustang: { suspension: 30, damping: 4.2, antiRoll: 0.95, weightBias: 0.55 },
  ford_shelby: { suspension: 28, damping: 4.0, antiRoll: 0.9, weightBias: 0.56 },
  ford_gt: { suspension: 42, damping: 5.6, antiRoll: 1.2, weightBias: 0.43 },
  ford_raptor: { suspension: 18, damping: 3.0, antiRoll: 0.6, weightBias: 0.65 },
  chevy_corvette: { suspension: 38, damping: 5.2, antiRoll: 1.15, weightBias: 0.49 },
  chevy_camaro: { suspension: 30, damping: 4.2, antiRoll: 0.95, weightBias: 0.55 },
  dodge_challenger: { suspension: 28, damping: 4.0, antiRoll: 0.9, weightBias: 0.58 },
  audi_r8: { suspension: 38, damping: 5.2, antiRoll: 1.15, weightBias: 0.46 },
  audi_rs6: { suspension: 32, damping: 4.6, antiRoll: 1.0, weightBias: 0.56 },
  koenigsegg_jesko: { suspension: 48, damping: 6.2, antiRoll: 1.35, weightBias: 0.44 },
  bugatti_chiron: { suspension: 44, damping: 5.8, antiRoll: 1.25, weightBias: 0.45 },
  subaru_wrx: { suspension: 32, damping: 4.6, antiRoll: 1.0, weightBias: 0.56 },
  mitsubishi_evo: { suspension: 34, damping: 4.8, antiRoll: 1.05, weightBias: 0.55 }
};

/* -------------------------------------------------------------------------- */
/* Vehicle modification system                                                */
/*                                                                             */
/* Mod types: engine, tires, suspension, brakes, nitro                         */
/* Each has 3 tiers with increasing cost and effect. Applied multiplicatively  */
/* to the base physics values in VehiclePhysics.                               */
/* -------------------------------------------------------------------------- */

export const VEHICLE_MODS = {
  engine: {
    name: 'Engine Tune',
    tiers: [
      { level: 1, cost: 15000, torqueMult: 1.10, powerMult: 1.05, desc: '+10% torque' },
      { level: 2, cost: 40000, torqueMult: 1.25, powerMult: 1.12, desc: '+25% torque' },
      { level: 3, cost: 90000, torqueMult: 1.45, powerMult: 1.20, desc: '+45% torque' },
    ]
  },
  tires: {
    name: 'Performance Tires',
    tiers: [
      { level: 1, cost: 10000, gripMult: 1.08, desc: '+8% grip' },
      { level: 2, cost: 25000, gripMult: 1.18, desc: '+18% grip' },
      { level: 3, cost: 55000, gripMult: 1.32, desc: '+32% grip' },
    ]
  },
  suspension: {
    name: 'Suspension',
    tiers: [
      { level: 1, cost: 12000, stiffnessMult: 1.15, antiRollMult: 1.10, desc: 'Stiffer suspension' },
      { level: 2, cost: 30000, stiffnessMult: 1.35, antiRollMult: 1.25, desc: 'Sport suspension' },
      { level: 3, cost: 65000, stiffnessMult: 1.60, antiRollMult: 1.45, desc: 'Race suspension' },
    ]
  },
  brakes: {
    name: 'Brakes',
    tiers: [
      { level: 1, cost: 8000, brakeMult: 1.15, desc: 'Better braking' },
      { level: 2, cost: 20000, brakeMult: 1.35, desc: 'Sport brakes' },
      { level: 3, cost: 45000, brakeMult: 1.60, desc: 'Race brakes' },
    ]
  },
  nitro: {
    name: 'Nitro System',
    tiers: [
      { level: 1, cost: 20000, nitroMult: 1.25, desc: 'Stronger boost' },
      { level: 2, cost: 50000, nitroMult: 1.50, desc: 'High-flow nitrous' },
      { level: 3, cost: 100000, nitroMult: 1.85, desc: 'Race nitrous' },
    ]
  }
};

export const MOD_TYPES = ['engine', 'tires', 'suspension', 'brakes', 'nitro'];

export const DEFAULT_VEHICLE_ID = 'bmw_m3';
export const STARTING_CREDITS = 50000;
