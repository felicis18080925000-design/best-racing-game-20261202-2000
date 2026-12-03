// The player's career, kept in localStorage: bank balance, cars owned and the one selected,
// garage upgrade levels, best lap per circuit and cups won.
import { SAVE_KEY } from './config.js';

const FRESH = {
  money: 2500,
  owned: ['comet'],
  car: 'comet',
  upgrades: { engine: 0, tires: 0, nitro: 0 },
  bestLaps: {},
  cupsWon: 0,
};

export function loadProfile() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) return { ...structuredClone(FRESH), ...JSON.parse(raw) };
  } catch {
    // No storage (private window): a fresh career that lasts this visit.
  }
  return structuredClone(FRESH);
}

export function saveProfile(profile) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(profile));
  } catch {
    // Storage off: progress lasts this visit only.
  }
}

export function freshProfile() {
  return structuredClone(FRESH);
}
