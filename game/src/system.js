// The Kestrel Reach: one star, five beacon planets, and the home station.
// Every position is fixed by the seed, so the map is the same on every run —
// the survey is about route and fuel, never about a reshuffled sky.

import { mulberry32, range } from './rng.js';

export const WORLD_SEED = 20261204;
export const BEACON_COUNT = 5;

export function buildSystem() {
  const rng = mulberry32(WORLD_SEED);
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: range(rng, -2600, 2600),
      y: range(rng, -1800, 1800),
      r: range(rng, 0.6, 2.1),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }

  const planets = [
    {
      id: 'virelle', name: 'Virelle', kind: 'Rocky amber world',
      x: -980, y: -420, radius: 64,
      colors: ['#c98a3d', '#8a5a22', '#e8b96a'],
      site: { name: 'Crystal Flats', resource: 'aetherium', amount: 6, note: 'Aetherium crystals hum under the dust.' },
      beacon: true,
    },
    {
      id: 'thalassa', name: 'Thalassa', kind: 'Ocean world',
      x: 720, y: -640, radius: 72,
      colors: ['#2f7fd0', '#174a86', '#7cc4f5'],
      site: { name: 'Ice Shelf', resource: 'ice', amount: 14, note: 'Water ice, clean enough to drink — and to burn.' },
      beacon: true,
    },
    {
      id: 'pyrrhos', name: 'Pyrrhos', kind: 'Volcanic world',
      x: 1150, y: 260, radius: 58,
      colors: ['#d0502a', '#7a2410', '#ff9a5a'],
      site: { name: 'Magma Vents', resource: 'helium3', amount: 9, note: 'Helium-3 vents sighing out of the crust.' },
      beacon: true,
    },
    {
      id: 'nimbus', name: 'Nimbus', kind: 'Banded gas giant',
      x: -420, y: 780, radius: 104,
      colors: ['#c9a86a', '#8a6a3d', '#e8d5a0'],
      site: { name: 'Storm Eye', resource: 'helium3', amount: 12, note: 'A storm wider than a moon, rich in Helium-3.' },
      beacon: true,
    },
    {
      id: 'ferrum', name: 'Ferrum', kind: 'Iron world',
      x: 240, y: 1020, radius: 52,
      colors: ['#9aa2b0', '#5a6270', '#d5dae2'],
      site: { name: 'Hollow Ridge', resource: 'aetherium', amount: 8, note: 'Hollow ridges — something mined here long ago.' },
      beacon: true,
    },
  ];

  return {
    star: { x: 0, y: 0, radius: 90 },
    station: { id: 'gate', name: 'Kestrel Gate', x: -180, y: 150, radius: 26 },
    planets,
    stars,
  };
}

// A planet's survey site: one scan charts its beacon and hauls its resource.
export function planetSite(planet) {
  return planet.site;
}
