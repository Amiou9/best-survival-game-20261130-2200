// The day/night clock: one cycle is DAY_LENGTH seconds, starting at dawn.
import { DAY_FRACTION, DAY_LENGTH, DUSK_FRACTION } from './config.js';

export function createClock() {
  return { time: 0, day: 1 };
}

/** 1 is full daylight, 0 is full night, fading smoothly through dusk and dawn. */
export function daylightAt(clock) {
  const t = (clock.time % DAY_LENGTH) / DAY_LENGTH;
  if (t < DAY_FRACTION) return 1;
  if (t < DAY_FRACTION + DUSK_FRACTION) return 1 - (t - DAY_FRACTION) / DUSK_FRACTION;
  if (t < 1 - DUSK_FRACTION) return 0;
  return (t - (1 - DUSK_FRACTION)) / DUSK_FRACTION;
}

export function isNight(clock) {
  return daylightAt(clock) < 0.35;
}

export function phaseName(clock) {
  const t = (clock.time % DAY_LENGTH) / DAY_LENGTH;
  const light = daylightAt(clock);
  if (light > 0.9) return 'Day';
  if (t > 1 - DUSK_FRACTION) return 'Dawn';
  if (light > 0.35) return 'Dusk';
  return 'Night';
}

/** Advance the clock; returns true when a new day dawns. */
export function advanceClock(clock, dt) {
  const before = Math.floor(clock.time / DAY_LENGTH);
  clock.time += dt;
  const after = Math.floor(clock.time / DAY_LENGTH);
  if (after > before) {
    clock.day += after - before;
    return true;
  }
  return false;
}

/** Jump the clock to a named moment (used by the screenshot scenes, through the real clock). */
export function setClockTo(clock, fractionOfDay) {
  const wholeDays = Math.floor(clock.time / DAY_LENGTH);
  clock.time = wholeDays * DAY_LENGTH + fractionOfDay * DAY_LENGTH;
}
