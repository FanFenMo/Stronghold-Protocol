import { hypot } from '../../detmath.js';
import { areaAllies, fieldAllies, hurt } from './helpers.js';
import { reborn } from './archetypes.js';

function delayedArea(battle, enemy, x, y, radius, seconds, fire) {
  battle.fx('ursusWarning', { x, y, r: radius, dur: seconds });
  battle.after(seconds, () => {
    if (enemy.alive) fire(areaAllies(battle, enemy, x, y, radius));
  }, { owner: enemy });
}

function lead(interval, fire, hidden) {
  return {
    left: 7, cd: interval, sil: true,
    fire(battle, enemy, ability) {
      if (hidden && enemy.hp <= enemy.s.maxHp / 2) ability.left = interval * 0.68;
      const allies = fieldAllies(battle, enemy);
      if (!allies.length) return;
      const first = enemy.blockedBy ?? allies.reduce((a, b) =>
        hypot(a.x - enemy.x, a.y - enemy.y) <= hypot(b.x - enemy.x, b.y - enemy.y) ? a : b);
      fire(battle, enemy, first, allies);
    },
  };
}

const foundry = hidden => [lead(20, (b, enemy, target) => {
  const x = target.x, y = target.y;
  b.addBuff(enemy, { key: 'ursus:foundry:plate', duration: 5, refresh: 'replace',
    shield: enemy.s.atk * 7, visible: true, source: enemy });
  delayedArea(b, enemy, x, y, 1.3, 2, (targets) => {
    b.fx('ursusEmberZone', { x, y, r: 1.3, dur: 1 });
    for (const ally of targets) hurt(b, enemy, ally, enemy.s.atk * 1.7, 'arts');
  });
}, hidden)];

const weaver = hidden => [lead(21, (b, enemy, first, allies) => {
  let target = first, most = 0;
  for (const ally of allies) {
    const count = allies.reduce((n, other) => n + Number(hypot(ally.x - other.x, ally.y - other.y) <= 1.65), 0);
    if (count > most) { target = ally; most = count; }
  }
  const x = target.x, y = target.y;
  delayedArea(b, enemy, x, y, 1.65, 2, () => {
    b.fx('ursusFrost', { x, y, r: 1.65, dur: 3 });
    for (let i = 0; i < 3; i++) b.after(i, () => {
      if (!enemy.alive) return;
      for (const ally of areaAllies(b, enemy, x, y, 1.65)) {
        hurt(b, enemy, ally, enemy.s.atk * 0.54, 'arts');
        b.addBuff(ally, { key: 'ursus:weaver:fray', duration: 1.35, refresh: 'replace', mods: { aspd: -25 }, source: enemy });
      }
    }, { owner: enemy });
  });
}, hidden)];

const current = hidden => [lead(16, (b, enemy, target) => {
  delayedArea(b, enemy, target.x, target.y, 0.85, 1.4, (targets) => {
    let selected = targets.includes(target) ? target : targets[0];
    const struck = new Set();
    for (let i = 0; selected && i < (hidden ? 5 : 3); i++) {
      b.fx('ursusCurrent', { x: selected.x, y: selected.y, r: 0.55, dur: 0.6 });
      hurt(b, enemy, selected, enemy.s.atk * 1.3 * (1 - i * 0.15), 'arts');
      struck.add(selected);
      selected = areaAllies(b, enemy, selected.x, selected.y, 1.65).find(ally => !struck.has(ally));
    }
  });
}, hidden)];

const ram = () => [{
  hitIn({ dmg }, _b, enemy) {
    if (!enemy.blockedBy && (dmg.type === 'phys' || dmg.type === 'arts')) dmg.mul *= 0.57;
  },
}, lead(17, (b, enemy, target) => {
  delayedArea(b, enemy, target.x, target.y, 1.4, 1.6, (targets) => {
    for (const ally of targets) hurt(b, enemy, ally, enemy.s.atk * 1.8, 'phys');
  });
}, false)];

const lancer = () => [{
  blocked(_event, _b, _e, state) { state.armed = true; },
  hitOut({ dmg }, _b, _e, state) {
    if (!state.armed || !dmg.isAttack) return;
    state.armed = false;
    dmg.mul *= 2.15;
  },
}];

export const URSUS_LEADERS = Object.freeze({
  enemy_ursus_foundry: () => foundry(false),
  enemy_ursus_foundry_core: () => foundry(true),
  enemy_ursus_weaver: () => weaver(false),
  enemy_ursus_weaver_core: () => weaver(true),
  enemy_ursus_current: () => current(false),
  enemy_ursus_current_core: () => current(true),
  enemy_ursus_ram: ram,
});

export const URSUS_ENEMIES = Object.freeze({
  enemy_ursus_lancer_1: lancer,
  enemy_ursus_lancer_2: lancer,
  enemy_ursus_husk_1: () => [reborn({ dur: 2, hpRatio: 0.55 })],
  enemy_ursus_husk_2: () => [reborn({ dur: 2, hpRatio: 0.72 })],
});
