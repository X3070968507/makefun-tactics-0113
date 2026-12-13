// Bannerfall — Ashen Vale Tactics: map, terrain and unit definitions.
// Everything here is original: names, classes, numbers and the valley itself.

export const COLS = 11;
export const ROWS = 8;

// . vale grass   F emberwood   H high ground   W river   R old ruins   S dawn shrine
export const MAP = [
  '..F..H..F..',
  '.R..WW...H.',
  'F..HW..F...',
  '..F...R..F.',
  '.H..RS..H..',
  '..F....W.R.',
  '.R..F.HW..F',
  '..H..F...R.',
];

export const TERRAIN = {
  '.': { name: 'Vale Grass', cost: 1, def: 0, pass: true, blurb: 'Open ground. No bonus.' },
  F: { name: 'Emberwood', cost: 2, def: 2, pass: true, blurb: '+2 DEF. Costs 2 to enter.' },
  H: { name: 'High Ground', cost: 2, def: 1, atk: 2, pass: true, blurb: '+2 ATK, +1 DEF. Costs 2.' },
  W: { name: 'Ashen River', cost: 99, def: 0, pass: false, blurb: 'Impassable. Ranged units shoot over it.' },
  R: { name: 'Old Ruins', cost: 1, def: 3, pass: true, blurb: '+3 DEF behind broken stone.' },
  S: { name: 'Dawn Shrine', cost: 1, def: 2, heal: 4, pass: true, blurb: '+2 DEF. Heals 4 at activation start.' },
};

// ability: { id, name, cd (rounds), range [min,max] or null for self/adjacent, blurb }
export const CLASSES = {
  knight: {
    title: 'Banner Knight', hp: 39, atk: 11, def: 5, move: 4, speed: 4, range: [1, 1],
    weapon: 'sword', cloak: '#2e5fa3', trim: '#f2c14e', skin: '#e8b48c', hair: '#4a3220',
    ability: { id: 'cleave', name: 'Banner Cleave', cd: 3, range: null, blurb: 'Strike every adjacent enemy for 70% damage.' },
    desc: 'Holds the line. Very hard to shift.',
  },
  archer: {
    title: 'Vale Archer', hp: 24, atk: 11, def: 2, move: 4, speed: 7, range: [2, 3],
    weapon: 'bow', cloak: '#2f7d4f', trim: '#d9e6a3', skin: '#d99e73', hair: '#20160e',
    ability: { id: 'volley', name: 'Ember Volley', cd: 3, range: [2, 3], blurb: 'Rain arrows on a tile and its neighbours (60%).' },
    desc: 'Deadly at range 2–3. Cannot shoot adjacent foes.',
  },
  mage: {
    title: 'Ember Mage', hp: 22, atk: 12, def: 1, move: 4, speed: 6, range: [1, 2],
    weapon: 'staff', cloak: '#7a3b8f', trim: '#ffb347', skin: '#f0c8a0', hair: '#b03a2e',
    ability: { id: 'nova', name: 'Ember Nova', cd: 3, range: [1, 2], blurb: 'Blast a plus-shaped area for 75% damage.' },
    desc: 'Fragile, but her fire ignores half of DEF.',
  },
  cleric: {
    title: 'Dawn Cleric', hp: 25, atk: 7, def: 3, move: 4, speed: 5, range: [1, 1],
    weapon: 'mace', cloak: '#e8e0cc', trim: '#c99700', skin: '#8a5a3b', hair: '#111111',
    ability: { id: 'mend', name: 'Dawn Mend', cd: 2, range: [0, 2], blurb: 'Heal an ally within 2 tiles for 13 HP.' },
    desc: 'Keeps the banner standing.',
  },
  scout: {
    title: 'Thorn Scout', hp: 28, atk: 10, def: 3, move: 6, speed: 9, range: [1, 1],
    weapon: 'dagger', cloak: '#3d6b6b', trim: '#a8dadc', skin: '#c68642', hair: '#0d0d0d',
    ability: { id: 'dash', name: 'Thorn Dash', cd: 2, range: null, blurb: 'Gain +4 movement this activation.' },
    desc: 'Acts first, moves farthest, +3 damage vs wounded foes.',
  },
  brute: {
    title: 'Ash Brute', hp: 34, atk: 11, def: 4, move: 4, speed: 3, range: [1, 1],
    weapon: 'axe', cloak: '#5a2d2d', trim: '#e07a3f', skin: '#9c7a5c', hair: '#1a1a1a',
    ability: { id: 'cleave', name: 'Ash Cleave', cd: 3, range: null, blurb: 'Strike every adjacent enemy for 70% damage.' },
    desc: 'A wall of ash and muscle.',
  },
  ashbow: {
    title: 'Ashbow Raider', hp: 22, atk: 9, def: 2, move: 4, speed: 7, range: [2, 3],
    weapon: 'bow', cloak: '#4a3b52', trim: '#c96f4a', skin: '#b08968', hair: '#26221f',
    ability: { id: 'volley', name: 'Cinder Volley', cd: 3, range: [2, 3], blurb: 'Rain arrows on a tile and its neighbours (60%).' },
    desc: 'Shoots over the river. Keep your distance or close in.',
  },
  hexer: {
    title: 'Cinder Hexer', hp: 20, atk: 10, def: 1, move: 4, speed: 6, range: [1, 2],
    weapon: 'staff', cloak: '#33302e', trim: '#e04f39', skin: '#d6ccc2', hair: '#5c5c5c',
    ability: { id: 'curse', name: 'Cinder Curse', cd: 3, range: [1, 2], blurb: 'Curse a foe: −4 ATK for 2 rounds.' },
    desc: 'Her curse blunts even the knight.',
  },
  wraith: {
    title: 'Vale Wraith', hp: 24, atk: 9, def: 2, move: 6, speed: 8, range: [1, 1],
    weapon: 'claw', cloak: '#263238', trim: '#80cbc4', skin: '#cfd8dc', hair: '#eceff1',
    ability: { id: 'drain', name: 'Soul Drain', cd: 3, range: [1, 1], blurb: 'Strike and heal for half the damage dealt.' },
    desc: 'Fast, and feeds on the wounded.',
  },
  skirmisher: {
    title: 'Ash Skirmisher', hp: 25, atk: 9, def: 3, move: 5, speed: 7, range: [1, 1],
    weapon: 'dagger', cloak: '#6d4c41', trim: '#ffab91', skin: '#a1887f', hair: '#212121',
    ability: { id: 'dash', name: 'Ash Dash', cd: 2, range: null, blurb: 'Gain +4 movement this activation.' },
    desc: 'Darts around the flanks.',
  },
};

// side: 'player' | 'enemy'. Positions are [col,row] on the map above.
export const ROSTER = [
  { name: 'Ser Branna', cls: 'knight', side: 'player', x: 2, y: 3 },
  { name: 'Wren', cls: 'scout', side: 'player', x: 2, y: 5 },
  { name: 'Tomas', cls: 'archer', side: 'player', x: 0, y: 1 },
  { name: 'Ilya', cls: 'mage', side: 'player', x: 0, y: 6 },
  { name: 'Sister Maude', cls: 'cleric', side: 'player', x: 1, y: 4 },
  { name: 'Ghor', cls: 'brute', side: 'enemy', x: 8, y: 3 },
  { name: 'Magg', cls: 'brute', side: 'enemy', x: 8, y: 5 },
  { name: 'Sable', cls: 'ashbow', side: 'enemy', x: 10, y: 2 },
  { name: 'Mother Cinder', cls: 'hexer', side: 'enemy', x: 10, y: 5 },
  { name: 'The Pale One', cls: 'wraith', side: 'enemy', x: 9, y: 4 },
  { name: 'Rook', cls: 'skirmisher', side: 'enemy', x: 9, y: 1 },
];

export const OBJECTIVE = 'Defeat the ash-raiders. The banner must not fall.';
