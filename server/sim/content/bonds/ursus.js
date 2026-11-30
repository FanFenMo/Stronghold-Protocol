import { BOND_LAYER_CAP } from '../../../../shared/constants.js';
import { URSUS_BOND, URSUS_DEFER_SECONDS, ursusBonuses } from '../../../../shared/ursus.js';
import * as S from '../support/index.js';

const BUFF = 'bond:ursus';

export function install(battle) {
  const teams = new Map();
  const byMember = new Map();
  const deferred = new Map();
  let tick = 0;

  for (const { playerId } of battle.players) {
    if (!S.bondActive(battle, playerId, URSUS_BOND)) continue;
    const members = S.bondMembers(battle, playerId, URSUS_BOND);
    const temporary = members.reduce((layers, unit) => S.baseChessId(unit) === 'chess_ursus_leto_a'
      ? layers + (S.isElite(unit) ? 8 : 4) : layers, 0);
    const team = { playerId, members, enhanced: S.bondActive(battle, playerId, URSUS_BOND, 2), temporary };
    teams.set(playerId, team);
    for (const unit of members) byMember.set(unit, team);
    refresh(team);
  }
  if (!teams.size) return;

  function refresh(team) {
    const layers = Math.min(BOND_LAYER_CAP, S.bondLayers(battle, team.playerId, URSUS_BOND) + team.temporary);
    team.bonuses = ursusBonuses(layers, team.enhanced);
    const { atkPct, hpPct } = team.bonuses;
    for (const unit of team.members) {
      const mods = { atkPct, hpPct };
      const id = S.baseChessId(unit);
      if (id === 'chess_ursus_veen_a') mods.aspd = Math.floor(layers / (S.isElite(unit) ? 1 : 2));
      if (id === 'chess_ursus_headb2_a') {
        const scale = Math.floor((layers + S.bondLayers(battle, team.playerId, 'miraShip')) / 10) * (S.isElite(unit) ? 2 : 1);
        mods.atkPct += scale * 0.01;
        mods.spRegen = scale * 0.1;
      }
      S.passiveBuff(battle, unit, BUFF, mods);
    }
  }

  battle.on('layerGain', ({ playerId, bondId }) => {
    const team = teams.get(playerId);
    if (team && (bondId === URSUS_BOND || bondId === 'miraShip')) battle.after(0, () => refresh(team));
  });

  battle.on('battleEnd', () => {
    for (const team of teams.values()) {
      let convert = 0;
      const count = S.bondState(battle, team.playerId, URSUS_BOND).count;
      for (const unit of team.members) {
        const id = S.baseChessId(unit), rank = S.isElite(unit) ? 2 : 1;
        if (id === 'chess_ursus_branch_a') convert += 2 * rank;
        if (id === 'chess_ursus_turdus_a') convert += count * rank;
      }
      if (convert && team.temporary) battle.addLayers(team.playerId, URSUS_BOND, Math.min(team.temporary, convert), 'garrison');
    }
  });

  battle.on('death', ({ unit, killer, reason, revivedBy }) => {
    deferred.delete(unit);
    for (const sources of deferred.values()) sources.delete(unit);
    if (reason !== 'killed' || revivedBy || !unit || unit.side !== 'enemy') return;
    const member = killer?.kind === 'token' ? killer.ownerUnit : killer;
    const team = byMember.get(member);
    if (!team) return;
    let extra = 0;
    for (const unit of team.members) {
      if (S.onField(unit) && S.baseChessId(unit) === 'chess_ursus_oxi_a') extra = Math.max(extra, S.isElite(unit) ? 4 : 2);
    }
    const next = Math.min(BOND_LAYER_CAP, team.temporary + team.bonuses.killLayers + extra);
    if (next === team.temporary) return;
    team.temporary = next;
    refresh(team);
  });

  battle.on('hpDamage', (hit) => {
    const { source, target } = hit;
    const team = byMember.get(target);
    if (!team?.enhanced || source?.side !== 'enemy' || !source.alive) return;
    const amount = hit.amount * team.bonuses.defer;
    hit.amount -= amount;

    let sources = deferred.get(target);
    if (!sources) deferred.set(target, sources = new Map());
    let pending = sources.get(source);
    if (!pending) sources.set(source, pending = { buckets: Array(URSUS_DEFER_SECONDS).fill(0), lastTick: 0 });
    const installment = amount / URSUS_DEFER_SECONDS;
    for (let i = 0; i < pending.buckets.length; i++) pending.buckets[i] += installment;
    pending.lastTick = tick + pending.buckets.length;
  });

  battle.every(1, () => {
    tick++;
    const slot = (tick - 1) % URSUS_DEFER_SECONDS;
    for (const [target, sources] of deferred) {
      if (!S.onField(target)) { deferred.delete(target); continue; }
      for (const [source, pending] of sources) {
        const amount = pending.buckets[slot];
        pending.buckets[slot] = 0;
        if (source.alive && target.alive && amount > 0) battle.loseHp(target, amount, { source, tags: [BUFF] });
        if (!source.alive || pending.lastTick <= tick) sources.delete(source);
      }
      if (!sources.size) deferred.delete(target);
    }
    for (const team of teams.values()) {
      if (!team.enhanced) continue;
      for (const unit of team.members) {
        if (!S.onField(unit)) continue;
        const amount = unit.s.atk * team.bonuses.blockDamage;
        for (const enemy of unit.blocking ?? []) {
          if (enemy.alive) battle.dealDamage(unit, enemy, { amount, type: 'arts', tags: [BUFF, 'periodic'] });
        }
      }
    }
  });
}
