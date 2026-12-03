// Every tunable number of Sunline GP in one place: the fixed step, the three cars, the three
// circuits of the Sunline Cup, the rival drivers, prize money, cup points and garage upgrades.

export const STEP = 1 / 60;
export const LAPS = 3;
export const TRACK_WIDTH = 16;
/** Distance from the centre line to the barrier on either side. */
export const WALL_OFFSET = 17;
export const SAVE_KEY = 'sunline-gp-profile-v1';

/**
 * The three cars. Speeds are metres per second (x3.6 for km/h), accelerations m/s².
 * grip is the most lateral acceleration the tyres hold before the car slides;
 * turn is the yaw rate at full lock at low speed.
 */
export const CARS = {
  comet: {
    id: 'comet', name: 'Comet GT', price: 0, blurb: 'Light wedge coupe. Turns in sharply, forgiving when it slides.',
    maxSpeed: 63, accel: 16, brake: 32, grip: 30, turn: 2.4, nitroPower: 1.0, mass: 1.0,
  },
  brute: {
    id: 'brute', name: 'Brute V8', price: 4000, blurb: 'Muscle car. Huge top speed and torque, heavy in corners, loves to drift.',
    maxSpeed: 71, accel: 18, brake: 27, grip: 24, turn: 2.0, nitroPower: 1.15, mass: 1.35,
  },
  viper: {
    id: 'viper', name: 'Viper F', price: 9000, blurb: 'Open-wheel racer. Fastest everywhere if you brake early and stay on the road.',
    maxSpeed: 76, accel: 20, brake: 36, grip: 36, turn: 2.6, nitroPower: 1.0, mass: 0.85,
  },
};
export const CAR_ORDER = ['comet', 'brute', 'viper'];

/** Garage upgrades: three levels each, bought with prize money. */
export const UPGRADES = {
  engine: { name: 'Engine', costs: [1500, 3000, 5500], blurb: '+4% top speed, +8% acceleration' },
  tires: { name: 'Tyres', costs: [1200, 2500, 4500], blurb: '+7% grip' },
  nitro: { name: 'Nitro', costs: [1000, 2000, 4000], blurb: '+25% nitro tank and refill' },
};

/**
 * The circuits. points are the centre line's control points in metres (x, z), closed into a loop;
 * the start/finish line stands on the first point, facing the second.
 */
export const TRACKS = [
  {
    id: 'saltmarsh', name: 'Saltmarsh Bay', theme: 'sunset', scale: 1.25, prizeScale: 1,
    blurb: 'Sunset seafront. A long main straight into a tight hairpin, then the dunes esses.',
    points: [[0, 0], [120, 0], [200, -10], [250, -60], [245, -130], [200, -165], [140, -150], [110, -100], [60, -90], [10, -140], [-60, -180], [-140, -160], [-185, -95], [-170, -30], [-110, 0]],
  },
  {
    id: 'pinecrest', name: 'Pinecrest Ridge', theme: 'forest', scale: 1.25, prizeScale: 1.3,
    blurb: 'Fast sweepers through the pines. Carry speed, but the last hook bites.',
    points: [[0, 0], [150, 0], [230, 30], [260, 100], [220, 170], [150, 180], [100, 140], [40, 150], [-20, 210], [-110, 220], [-170, 160], [-160, 80], [-100, 60], [-80, 10]],
  },
  {
    id: 'harbor', name: 'Harbor Lights', theme: 'night', scale: 1.2, prizeScale: 1.6,
    blurb: 'Night street circuit by the docks. Square corners and a chicane under the lamps.',
    points: [[0, 0], [180, 0], [215, 15], [225, 50], [215, 120], [195, 140], [120, 145], [95, 165], [90, 220], [70, 245], [-40, 250], [-70, 230], [-75, 140], [-60, 110], [-70, 40], [-50, 8]],
  },
];

/** The rival field: name, car, paint and how close to the limit each drives (1 = perfect). */
export const RIVALS = [
  { name: 'Rhea Voss', car: 'viper', color: 0x2f7fff, skill: 0.95 },
  { name: 'Tomas Kade', car: 'brute', color: 0x24c768, skill: 0.93 },
  { name: 'Juno Park', car: 'comet', color: 0xa056ff, skill: 0.94 },
  { name: 'Ilya Brandt', car: 'brute', color: 0xffd21f, skill: 0.91 },
  { name: 'Mara Quill', car: 'viper', color: 0xf4f4f4, skill: 0.9 },
];
export const PLAYER_NAME = 'YOU';
export const PLAYER_COLOR = 0xff5a1f;

/** Prize money by finishing place (times the track's prizeScale), and cup points. */
export const PRIZES = [5000, 3000, 2000, 1200, 700, 400];
export const POINTS = [10, 6, 4, 3, 2, 1];
export const DRIFT_CASH_PER_SECOND = 90;
export const FASTEST_LAP_BONUS = 750;

export const KMH = 3.6;
