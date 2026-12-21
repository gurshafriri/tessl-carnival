import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  SWAY,
  THROWER,
  bottleAt,
  createState,
  step,
  swayAt,
  throwRing,
} from './game';

/** Throws at (x, y) with no sway, then lets the ring land. */
function throwAndLand(state: ReturnType<typeof createState>, x: number, y: number) {
  state.time = 0;
  expect(throwRing(state, x, y)).toBe(true);
  step(state, FLIGHT_TIME);
}

describe('ring toss', () => {
  it('starts with a full set of rings, no score and a grid of bottles', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 100)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.flying).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    throwRing(state, 400, 100);
    expect(throwRing(state, 400, 100)).toBe(false);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.rings = 0;
    expect(throwRing(state, 400, 100)).toBe(false);
    expect(state.flying).toBeNull();
  });

  it('never throws below the thrower', () => {
    const state = createState();
    throwRing(state, 400, THROWER.y + 100);
    expect(state.flying?.toY).toBe(THROWER.y);
  });

  it('pushes the throw sideways by the sway', () => {
    const state = createState();
    state.time = 1;
    throwRing(state, 400, 100);
    expect(state.flying?.toX).toBe(400 + swayAt(1));
  });

  it('keeps the sway within its limit', () => {
    for (let t = 0; t < 10; t += 0.1) expect(Math.abs(swayAt(t))).toBeLessThanOrEqual(SWAY);
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwAndLand(state, bottle.x + 5, bottle.y);
    expect(state.score).toBe(bottle.points);
    expect(state.flying).toBeNull();
    expect(state.landed).toEqual([{ x: bottle.x, y: bottle.y, scored: true }]);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwAndLand(state, 20, 450);
    expect(state.score).toBe(0);
    expect(state.landed).toEqual([{ x: 20, y: 450, scored: false }]);
  });

  it('keeps the ring in the air until its flight is over', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwRing(state, bottle.x, bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.flying).not.toBeNull();
    expect(state.score).toBe(0);
  });

  it('only rings a neck within reach', () => {
    const { bottles } = createState();
    const bottle = bottles[0];
    expect(bottleAt(bottles, bottle.x + NECK_RADIUS, bottle.y)).toBe(bottle);
    expect(bottleAt(bottles, bottle.x + NECK_RADIUS + 1, bottle.y)).toBeUndefined();
  });

  it('scores bottles further back higher', () => {
    const { bottles } = createState();
    const back = bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
    for (const a of bottles) {
      for (const b of bottles) if (a.y < b.y) expect(a.points).toBeGreaterThan(b.points);
    }
  });

  it('ends the round when the last ring lands', () => {
    const state = createState();
    for (let i = 0; i < RINGS_PER_ROUND; i++) throwAndLand(state, 20, 450);
    expect(state.rings).toBe(0);
    expect(state.phase).toBe('over');
  });

  it('keeps playing while the last ring is in the air', () => {
    const state = createState();
    state.rings = 1;
    throwRing(state, 20, 450);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
  });
});
