/** Pure flight physics shared by the run and the test bot. */
import { PHYSICS, LAYERS, CLOUD_TYPES } from '../config.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function cruiseSpeed(distance) {
    return PHYSICS.baseSpeed + clamp(distance * PHYSICS.speedPerMetre, 0, PHYSICS.maxSpeedGain);
}

/**
 * Gravity as a multiple of normal. Negative underwater (buoyancy lifts you),
 * and it fades away the higher you go in space.
 */
export function gravityAt(y, underwater, helmet = false) {
    if (underwater) return -0.75;
    if (y < LAYERS.space) return 1;
    const t = clamp((y - LAYERS.space) / 120, 0, 1);
    return (0.55 - 0.27 * t) * (helmet ? 0.8 : 1);
}

export function stepVertical(body, dt, gravity, drag) {
    body.vy -= PHYSICS.gravity * gravity * dt;
    body.vy *= Math.exp(-drag * dt);
    if (gravity < 0) body.vy = Math.min(body.vy, -PHYSICS.maxFall);
    else body.vy = Math.max(body.vy, PHYSICS.maxFall * Math.sqrt(gravity));
    body.vy = clamp(body.vy, -PHYSICS.maxRise, PHYSICS.maxRise);
    if (body.y > LAYERS.ceiling && body.vy > 0) body.vy *= Math.exp(-6 * dt);
    if (gravity < 0 && body.y < LAYERS.seaFloor && body.vy < 0) body.vy *= Math.exp(-8 * dt);
    body.y += body.vy * dt;
}

/** New vertical speed after a tap. `dir` is -1 underwater, where tapping dives. */
export function tapVelocity(vy, power, dir = 1) {
    return dir * Math.min(PHYSICS.maxRise, Math.max(vy * dir, 0) * PHYSICS.momentumKeep + power);
}

export function bounceVelocity(type, impactVy) {
    return Math.min(PHYSICS.maxRise, CLOUD_TYPES[type].bounce + Math.max(0, -impactVy) * 0.1);
}

export const CLOUD_HALF_HEIGHT = 0.55;
export const cloudTop = (cloud) => cloud.y + CLOUD_HALF_HEIGHT;

/** True when a falling body crossed the top of the cloud during this step. */
export function landsOn(prevY, body, cloud) {
    if (body.vy > 0) return false;
    const r = PHYSICS.radius;
    if (Math.abs(body.x - cloud.x) > cloud.w / 2 + r * 0.55) return false;
    const top = cloudTop(cloud);
    return prevY - r >= top - 0.45 && body.y - r <= top;
}
