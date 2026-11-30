export const URSUS_BOND = 'ursusShip';
export const URSUS_THRESHOLDS = Object.freeze([3, 6]);
export const URSUS_DEFER_SECONDS = 10;

export function ursusBonuses(layers, enhanced) {
  return {
    atkPct: 0.35 + 0.0075 * layers,
    hpPct: 0.10 + 0.003 * layers,
    killLayers: enhanced ? 4 : 2,
    defer: enhanced ? Math.min(0.65, 0.15 + 0.0005 * layers) : 0,
    blockDamage: enhanced ? 0.50 + 0.0025 * layers : 0,
  };
}
