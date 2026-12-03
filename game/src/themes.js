// The look of each circuit: sky gradient, fog, sun, ground and verge colours, barrier boards and
// what grows or stands beside the track.

export const THEMES = {
  sunset: {
    skyTop: 0x3554b8, skyHorizon: 0xffb070, sunColor: 0xffd58a, sunDir: [-0.55, 0.2, 0.82],
    fog: 0xf0b48a, fogNear: 260, fogFar: 1100,
    sunIntensity: 3.2, hemiSky: 0xffe2c8, hemiGround: 0x6a5a48, hemiIntensity: 1.6,
    ground: '#6d9a45', groundSpecks: ['#5f8a3a', '#7fae52', '#8a9a4a'],
    verge: '#e1c78f', vergeSpecks: ['#d2b57c', '#ecd6a5', '#c9a96e'],
    asphalt: '#4a4b52', water: 0x2f6f9a, barrier: ['#ffffff', '#1d6fd8'],
    words: ['SALTMARSH', 'GP', 'BAYLINE', 'SUNLINE'], trees: 'palm', treeCount: 170, exposure: 1.0,
  },
  forest: {
    skyTop: 0x3b7fd6, skyHorizon: 0xcfe7f5, sunColor: 0xfff4d8, sunDir: [0.45, 0.75, 0.35],
    fog: 0xbfd8e6, fogNear: 200, fogFar: 950,
    sunIntensity: 3.0, hemiSky: 0xd8ecff, hemiGround: 0x3c5a2c, hemiIntensity: 1.1,
    ground: '#4f8a3a', groundSpecks: ['#3f7a2f', '#5fa046', '#6a8f3a'],
    verge: '#79a858', vergeSpecks: ['#6c9a4c', '#8bb866', '#5d8a40'],
    asphalt: '#45474d', water: null, barrier: ['#ffd21f', '#16181d'],
    words: ['PINECREST', 'RIDGE', 'TIMBER', 'SUNLINE'], trees: 'pine', treeCount: 420, exposure: 1.0,
  },
  night: {
    skyTop: 0x05070f, skyHorizon: 0x1c2550, sunColor: 0x9fb8ff, sunDir: [0.3, 0.6, -0.5],
    fog: 0x101634, fogNear: 120, fogFar: 650,
    sunIntensity: 1.1, hemiSky: 0x6a7ad0, hemiGround: 0x2a2a3a, hemiIntensity: 1.9,
    ground: '#2e3138', groundSpecks: ['#292c33', '#353941', '#30333b'],
    verge: '#5d6068', vergeSpecks: ['#53565e', '#686b73', '#4c4f57'],
    asphalt: '#52545c', water: 0x0c1a33, barrier: ['#ff2f7a', '#16181d'],
    words: ['HARBOR', 'LIGHTS', 'DOCK 9', 'SUNLINE'], trees: 'city', treeCount: 0, exposure: 1.45,
  },
};
