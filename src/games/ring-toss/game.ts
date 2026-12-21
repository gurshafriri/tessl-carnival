import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 8;
/** How close to a bottle's neck, in pixels, a ring must land to score. */
export const NECK_RADIUS = 14;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How far, in pixels, the aim sways left and right of the pointer. */
export const SWAY = 30;
const SWAY_SPEED = 2.5;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 40 } as const;
const COLUMNS = 5;
const COLUMN_SPACING = 90;
/** Back to front: bottles further back score more. */
const ROWS = [
  { y: 130, points: 30 },
  { y: 200, points: 20 },
  { y: 270, points: 10 },
];

export interface Bottle {
  /** Where the top of the neck is. */
  x: number;
  y: number;
  points: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** How far through its flight the ring is, from 0 to 1. */
  progress: number;
}

export interface LandedRing {
  x: number;
  y: number;
  scored: boolean;
}

export interface RingTossState {
  bottles: Bottle[];
  flying: Ring | null;
  landed: LandedRing[];
  rings: number;
  score: number;
  /** Seconds since the round started, which drives the sway. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const left = WIDTH / 2 - ((COLUMNS - 1) * COLUMN_SPACING) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, i) => ({
      x: left + i * COLUMN_SPACING,
      y: row.y,
      points: row.points,
    })),
  );
  return {
    bottles,
    flying: null,
    landed: [],
    rings: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the aim has swayed from the pointer at `time` seconds. */
export function swayAt(time: number): number {
  return SWAY * Math.sin(time * SWAY_SPEED);
}

/** The bottle a ring landing at (x, y) rings, if any. */
export function bottleAt(bottles: readonly Bottle[], x: number, y: number): Bottle | undefined {
  return bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS);
}

/**
 * Throws one ring towards the aim point, pushed sideways by the sway. Returns
 * false if nothing was thrown: the round is over, no rings are left, or a ring
 * is still in the air.
 */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0 || state.flying) return false;
  state.flying = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + swayAt(state.time),
    toY: Math.min(aimY, THROWER.y),
    progress: 0,
  };
  state.rings -= 1;
  return true;
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  const ring = state.flying;
  if (ring) {
    ring.progress = Math.min(ring.progress + dt / FLIGHT_TIME, 1);
    if (ring.progress === 1) {
      const bottle = bottleAt(state.bottles, ring.toX, ring.toY);
      if (bottle) state.score += bottle.points;
      // A ringer sits on the neck; a miss lies where it fell.
      state.landed.push(
        bottle
          ? { x: bottle.x, y: bottle.y, scored: true }
          : { x: ring.toX, y: ring.toY, scored: false },
      );
      state.flying = null;
    }
  }

  if (state.rings === 0 && !state.flying) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, NECK_RADIUS + 4, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(WIDTH / 2 - 250, row.y + 46, 500, 8);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small');
    ctx.textAlign = 'left';
    ctx.fillText(`${row.points}`, WIDTH / 2 + 262, row.y + 54);
  }

  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 4, bottle.y, 8, 18);
    ctx.beginPath();
    ctx.roundRect(bottle.x - 13, bottle.y + 16, 26, 30, 6);
    ctx.fill();
  }

  for (const ring of state.landed) {
    drawRing(
      ctx,
      ring.x,
      ring.y + (ring.scored ? 10 : 0),
      ring.scored ? colors.accent : colors.muted,
    );
  }

  const flying = state.flying;
  if (flying) {
    const t = flying.progress;
    const x = flying.fromX + (flying.toX - flying.fromX) * t;
    // Lift the ring into an arc on the way.
    const y = flying.fromY + (flying.toY - flying.fromY) * t - Math.sin(t * Math.PI) * 80;
    drawRing(ctx, x, y, colors.accent);
  }

  if (state.phase === 'playing') {
    const swayX = aim.x + swayAt(state.time);
    const aimY = Math.min(aim.y, THROWER.y);
    ctx.strokeStyle = colors.danger;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(swayX, aimY, 8, 0, Math.PI * 2);
    ctx.moveTo(swayX - 12, aimY);
    ctx.lineTo(swayX + 12, aimY);
    ctx.moveTo(swayX, aimY - 12);
    ctx.lineTo(swayX, aimY + 12);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
