import { URSUS_BOND } from '../../../../../shared/ursus.js';
import { dirVec } from '../../../dir.js';
import { hypot } from '../../../detmath.js';
import { alliesInGridOf, giveSp, skillBusy } from '../shared/tier1.js';
import * as S from '../../support/index.js';

const duration = (fields) => ({ skill: { kind: 'duration', ...fields } });
const rank = (chess, normal, elite) => chess.isGolden ? elite : normal;
const nearby = (battle, unit, radius) => battle.allyUnits.filter(ally =>
  ally !== unit && S.onField(ally) && S.isOp(ally) && ally.ownerId === unit.ownerId &&
  hypot(ally.x - unit.x, ally.y - unit.y) <= radius);

function pulse(battle, unit, interval, fire) {
  fire();
  unit.mem.ursusPulse = battle.every(interval, fire, { owner: unit });
}

function stopPulse({ unit }) {
  unit.mem.ursusPulse?.cancel();
  delete unit.mem.ursusPulse;
}

function frostSupport(chess) {
  function handoff(battle, unit, previous = null) {
    const allies = alliesInGridOf(battle, unit).filter(ally => ally !== unit && ally !== previous &&
      S.isOp(ally) && ally.ownerId === unit.ownerId && !skillBusy(ally));
    allies.sort((a, b) => Number(a.hp >= a.s.maxHp * 0.55) - Number(b.hp >= b.s.maxHp * 0.55) || a.id - b.id);
    const next = allies[0];
    unit.mem.ursusWard = next;
    const key = `ursus:ward:${unit.id}`;
    if (previous) battle.removeBuff(previous, key);
    if (!next) return;
    if (previous) giveSp(next, rank(chess, 3, 5));
    battle.addBuff(next, { key, duration: 8, shield: unit.s.atk * rank(chess, 1.6, 1.8),
      refresh: 'replace', visible: true, source: unit });
    battle.fx('ursusFrost', { x: next.x, y: next.y, id: next.id, r: 0.65, dur: 1.1 });
  }
  return {
    ...duration({
      mods: { aspd: rank(chess, 60, 70) },
      attack: { maxTargets: 3, atkScale: rank(chess, 1.45, 1.6),
        onHit({ battle, unit, target }) { battle.applyStatus(target, 'stun', { duration: 0.5, source: unit }); } },
      onStart({ battle, unit }) { handoff(battle, unit); },
      onEnd({ unit }) { delete unit.mem.ursusWard; },
    }),
    install(battle, unit) {
      battle.on('skillStart', ({ unit: ally }) => {
        if (unit.mem.ursusWard === ally && S.onField(unit)) handoff(battle, unit, ally);
      }, { owner: unit });
      battle.on('death', ({ unit: victim, reason }) => {
        if (reason !== 'killed' || victim.side !== 'enemy' || !S.onField(unit)) return;
        if (!unit.rangeKeySet.has(Math.round(victim.y) * battle.grid.cols + Math.round(victim.x))) return;
        S.gainLayers(battle, { playerId: unit.ownerId, bonds: [URSUS_BOND, 'swiftShip'], n: rank(chess, 1, 2), source: unit,
          reason: 'garrison', cap: rank(chess, 16, 32), capKey: unit.id });
      }, { owner: unit });
    },
  };
}

function emberGuard(chess) {
  return duration({
    mods: { atkPct: rank(chess, 0.65, 0.8) },
    onStart({ battle, unit, skill }) {
      const start = battle.time;
      let expanded = false;
      const [dr, dc] = dirVec(unit.dir);
      pulse(battle, unit, 2, () => {
        const wide = battle.time - start >= skill.duration / 2;
        const x = unit.x + dc * (wide ? 2 : 1), y = unit.y + dr * (wide ? 2 : 1);
        const radius = wide ? 2.15 : 1.35;
        if (battle.time === start || wide !== expanded) {
          battle.fx('ursusEmberZone', { x, y, r: radius, dur: skill.duration / 2, key: `ursus:ember:${unit.id}` });
          expanded = wide;
        }
        for (const enemy of battle.foesInRadius(x, y, radius)) {
          battle.dealDamage(unit, enemy, { amount: unit.s.atk * rank(chess, 1.3, 1.55), type: 'arts', tags: ['skill', 'periodic'] });
        }
      });
    },
    onEnd({ battle, unit }) {
      stopPulse({ unit });
      battle.fx('ursusZoneEnd', { x: unit.x, y: unit.y, key: `ursus:ember:${unit.id}` });
    },
  });
}

export default {
  chess_ursus_branch_a: (_bb, chess) => duration({ mods: { atkPct: rank(chess, 0.8, 1), defPct: rank(chess, 0.3, 0.4) } }),
  chess_ursus_leto_a: (_bb, chess) => duration({ mods: { atkPct: rank(chess, 0.5, 0.8) }, attack: { maxTargets: 2 } }),
  chess_ursus_glassb_a: (_bb, chess) => duration({ mods: { atkPct: rank(chess, 0.25, 0.3) },
    attack: { maxTargets: 3, onHit({ battle, unit, target }) { battle.applyStatus(target, 'sluggish', { duration: 1.1, source: unit }); } } }),
  chess_ursus_turdus_a: (_bb, chess) => duration({
    onStart({ battle, unit }) {
      pulse(battle, unit, 1, () => {
        const injured = alliesInGridOf(battle, unit).filter(ally => ally.hp < ally.s.maxHp);
        injured.sort((a, b) => a.hp / a.s.maxHp - b.hp / b.s.maxHp || a.id - b.id);
        for (const ally of injured.slice(0, 2)) battle.heal(unit, ally, unit.s.atk * rank(chess, 0.2, 0.26), { periodic: true });
      });
    },
    onEnd: stopPulse,
  }),
  chess_ursus_alga_a: (_bb, chess) => duration({ mods: { atkPct: rank(chess, 0.4, 0.5) },
    attack: { onHit({ battle, unit }) {
      const allies = nearby(battle, unit, 2);
      allies.sort((a, b) => hypot(a.x - unit.x, a.y - unit.y) - hypot(b.x - unit.x, b.y - unit.y) || a.id - b.id);
      if (allies[0]) battle.addBuff(allies[0], { key: 'ursus:guidance', duration: 2, refresh: 'replace', mods: { aspd: rank(chess, 14, 20) }, source: unit });
    } } }),
  chess_ursus_helage_a: (_bb, chess) => ({
    ...duration({ mods: { atkPct: rank(chess, 0.35, 0.5), dodgePhys: 0.75 },
      attack: { onHit({ battle, unit }) { battle.heal(unit, unit, unit.s.atk * 0.16); } } }),
    install(battle, unit) {
      battle.on('deploy', ({ unit: deployed }) => {
        if (deployed !== unit) return;
        S.gainLayers(battle, { playerId: unit.ownerId, bonds: [URSUS_BOND, 'raidShip'],
          n: rank(chess, 4, 8), cap: rank(chess, 12, 24), capKey: unit.id, source: unit, reason: 'garrison' });
      }, { owner: unit });
    },
  }),
  chess_ursus_veen_a: (_bb, chess) => duration({ mods: { aspd: rank(chess, 85, 110) },
    attack: { onHit({ battle, unit, target }) {
      const rebound = battle.foesInRadius(target.x, target.y, 1.65, true).find(enemy => enemy !== target);
      if (rebound) battle.dealDamage(unit, rebound, { amount: unit.s.atk * rank(chess, 0.55, 0.65), type: 'arts', tags: ['skill', 'addition'] });
    } } }),
  chess_ursus_headb2_a: (_bb, chess) => duration({
    mods: { atkPct: rank(chess, 0.6, 0.75), defPct: rank(chess, 0.4, 0.5) },
    attack: { splashRadius: 1.05, splashScale: 0.7 },
    onStart({ battle, unit, skill }) {
      for (const ally of nearby(battle, unit, 1.75)) {
        if (!S.unitBonds(ally).includes(URSUS_BOND)) continue;
        battle.addBuff(ally, { key: `ursus:advance:${unit.id}`, duration: skill.duration, refresh: 'replace',
          mods: { atkPct: rank(chess, 0.14, 0.18) }, source: unit });
      }
    },
  }),
  chess_ursus_tocka_a: (_bb, chess) => frostSupport(chess),
  chess_ursus_oxi_a: (_bb, chess) => emberGuard(chess),
};
