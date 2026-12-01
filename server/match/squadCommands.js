import { ERR } from '../../shared/constants.js';
import { createRng, deriveSeed } from '../sim/rng.js';
import { preferBondInShop } from '../sim/content/bands/meta.js';
import { triggerGainEffects } from '../sim/content/garrisons/meta.js';
import { makeCtx } from './effectsMeta.js';

const OK = Object.freeze({ ok: true });
const unavailable = () => ({ error: ERR.BAD_TARGET, detail: '该指令当前不可用' });
const FOLLOWERS = 'band_random';
export const SQUAD_DICE = Object.freeze({
  effectId: 'custom_squad_dice',
  kind: 'ally',
  name: '投机骰子',
  desc: '从三个可用指令中选择一个，作为本局接下来使用的分队指令。',
});
const PROJECTION_SPENT = 'squad:projection:used';
const COINS_READY_ROUND = 'squad:coins:readyRound';
const MUTATION_ITEM = 'chess_item_5_08_e_a';
const PROJECTION_ITEM = 'chess_item_5_06_e_b';
const COIN_ITEM = 'chess_item_3_12_e_a';

const COMMANDS = {
  mutation: { name: '突变细胞', kind: 'target', text: '拖给干员，战斗结算后升一阶。最高六阶。' },
  projection: { name: '博士投影', kind: 'target', text: '拖给一名初始干员，立即晋升为精锐。' },
  coins: { name: '骑士储蓄罐', kind: 'click', text: '使用一份次数，随机获得 1–6 资金。' },
  fire: { name: '广交豪杰', kind: 'click', text: '刷新调度中心，优先招募一名炎干员。' },
  support: { name: '御守之力', kind: 'target', text: '拖给一名拥有获得时特质的干员，再触发一次该特质。' },
  exchange: { name: '替身娃娃', kind: 'passive', text: '首次出售初始干员时，与调度中心的随机干员交换。' },
  encore: { name: '二重奏', kind: 'passive', text: '首次合成精锐干员时追加一次晋升奖励。' },
};

const COMMAND_BANDS = {
  projection: 'band_mlyss',
  coins: 'band_justin',
  fire: 'band_duyaoy',
  support: null,
  exchange: 'band_vodfox',
  encore: 'band_bonus',
};
const DRAW_LIMITS = { projection: 1, coins: 1, fire: 2, support: 1, exchange: 1, encore: 1 };

function drawCommands(ps, round, count, source, exclude = null) {
  const pool = Object.keys(DRAW_LIMITS).filter(id => {
    const band = COMMAND_BANDS[id];
    if (id === exclude || (band && (ps.bandId === band || !ps.gd.band(band)))) return false;
    if (id === 'projection') return !ps.counters[PROJECTION_SPENT];
    if (id === 'coins') return !(ps.counters[COINS_READY_ROUND] > round);
    return true;
  });
  const rng = createRng(deriveSeed(ps.m.seed, `squad-command:${ps.seat}:${round}${source === 'dice' ? ':dice' : ''}`));
  return { source, round, choices: rng.shuffle(pool).slice(0, count), selected: null, used: 0, passiveBand: null };
}

function currentDraft(ps) {
  return ps.squadDice?.pending || ps.squadDice?.current || ps.squadRound;
}

function passiveRemaining(ps, id, round) {
  if (id === 'encore') return ps.counters['band:bonus:round'] === round ? 0 : 1;
  return ps.counters['band:vodfox:r'] === round && ps.counters['band:vodfox'] > 0 ? 0 : 1;
}

/** 展示和操作使用同一个已有道具库存。 */
function itemStock(ps, id) {
  return [...ps.hand, ...ps.temp].filter(piece => piece?.kind === 'item' && piece.id === id);
}

function targetsFor(ps, id) {
  const pieces = ps.allChess();
  if (id === 'projection') return pieces.filter(piece => !ps.gd.isGolden(piece.id) && ps.gd.goldenIdOf(piece.id));
  if (id === 'support') return pieces.filter(piece => ps.gd.chess(piece.id).garrisonIds?.some(garrison =>
    ps.gd.garrison(garrison)?.eventType === 'SERVER_GAIN'));
  return pieces;
}

function view(ps, id, remaining, { reason = '', cost = 0, itemUid = null } = {}) {
  const command = COMMANDS[id];
  const targets = command.kind === 'target' ? targetsFor(ps, id).map(piece => piece.uid) : [];
  const holdingCoins = id === 'coins' && ps.bandId === 'band_justin';
  const needsUnit = remaining > 0 && ((command.kind === 'target' && !targets.length) || (holdingCoins && !targetsFor(ps, id).length));
  const status = reason || (needsUnit ? '需要可用的干员' : cost > ps.funds ? '资金不足' : '');
  return {
    id, ...command, remaining, status, cost, targets, itemUid,
    usable: !ps._gate() && !status && remaining > 0 && command.kind !== 'passive',
  };
}

export function beginSquadRound(ps, round) {
  if (ps.squadDice) {
    const active = ps.squadDice.current;
    ps.squadDice.pending = null;
    if (active) {
      active.round = round;
      active.used = 0;
      return;
    }
  }
  if (ps.bandId !== FOLLOWERS) return;
  ps.squadRound = drawCommands(ps, round, 2, 'followers');
}

export function openSquadDice(ps) {
  const current = currentDraft(ps);
  const pending = drawCommands(ps, ps.m.round, 3, 'dice', current?.selected);
  if (!pending.choices.length) return;
  ps.squadDice ??= { current: null, pending: null };
  ps.squadDice.pending = pending;
  ps.dirty();
}

export function squadCommandView(ps) {
  const round = ps.m.round;
  const cost = ps.shop.freeRefreshes > 0 ? 0 : ps.gd.refreshPrice;
  const draft = currentDraft(ps);
  if (draft?.round === round) {
    const id = draft.selected;
    if (!id) return { round, source: draft.source, choices: draft.choices.map(id => ({ id, ...COMMANDS[id] })) };
    let remaining = Math.max(0, DRAW_LIMITS[id] - draft.used);
    if (draft.passiveBand) remaining = passiveRemaining(ps, id, round);
    if (id === 'projection' && ps.counters[PROJECTION_SPENT]) remaining = 0;
    if (id === 'coins' && ps.counters[COINS_READY_ROUND] > round) remaining = 0;
    return { round, current: view(ps, id, remaining, { cost: id === 'fire' ? cost : 0 }) };
  }
  switch (ps.bandId) {
    case 'band_quintus': {
      const start = ps.gd.band('band_quintus').params.round;
      const stock = itemStock(ps, MUTATION_ITEM);
      const reason = round < start ? `第${start}回合开放` : stock.length ? '' : '整备区暂无突变细胞';
      return { round, current: view(ps, 'mutation', stock.length, { reason, itemUid: stock[0]?.uid }) };
    }
    case 'band_mlyss':
      return { round, current: view(ps, 'projection', itemStock(ps, PROJECTION_ITEM).length) };
    case 'band_justin':
      return { round, current: view(ps, 'coins', itemStock(ps, COIN_ITEM).length) };
    case 'band_duyaoy':
      return { round, current: view(ps, 'fire', Math.max(0, 2 - ps.round.refreshes), { cost }) };
    case 'band_vodfox':
      return { round, current: view(ps, 'exchange', passiveRemaining(ps, 'exchange', round)) };
    case 'band_bonus':
      return { round, current: view(ps, 'encore', passiveRemaining(ps, 'encore', round)) };
    default:
      return null;
  }
}

export function pickSquadCommand(ps, id, round) {
  const gate = ps._gate(); if (gate) return gate;
  const draft = currentDraft(ps);
  if (round !== ps.m.round || draft?.round !== round || draft.selected || !draft.choices.includes(id)) return unavailable();
  draft.selected = id;
  if (COMMANDS[id].kind === 'passive') draft.passiveBand = COMMAND_BANDS[id];
  if (draft === ps.squadDice?.pending) {
    ps.squadDice.current = draft;
    ps.squadDice.pending = null;
  }
  ps.dirty();
  return OK;
}

export function useSquadCommand(ps, id, round, uid, replaceUid = null) {
  const gate = ps._gate(); if (gate) return gate;
  const command = squadCommandView(ps)?.current;
  if (round !== ps.m.round || command?.id !== id || !command.usable) return unavailable();
  if (command.kind === 'target' && !command.targets.includes(uid)) return unavailable();

  const draft = currentDraft(ps);
  if (draft?.round !== round || draft.selected !== id) {
    if (id === 'fire') return ps.refresh();
    const itemId = id === 'mutation' ? MUTATION_ITEM : id === 'projection' ? PROJECTION_ITEM : COIN_ITEM;
    const targetUid = id === 'coins' ? targetsFor(ps, id)[0]?.uid : uid;
    if (id === 'mutation' && replaceUid == null) {
      const target = ps.find(targetUid).piece;
      if ((target.items?.length ?? 0) >= ps.gd.equipSlots(target.id)) return { error: ERR.BAD_TARGET, detail: '请先选择要替换的装备' };
    }
    return ps.equip(itemStock(ps, itemId)[0].uid, targetUid, replaceUid);
  }

  if (id === 'projection') {
    if (!ps.promote(ps.find(uid).piece)) return unavailable();
    ps.counters[PROJECTION_SPENT] = 1;
  } else if (id === 'coins') {
    const { min, max } = ps.gd.item(COIN_ITEM).params;
    const ctx = makeCtx(ps.m, ps, { kind: 'band', key: 'band:squad-command', bandId: ps.bandId }, 'onEquip');
    const coins = min + ctx.rng.int(max - min + 1);
    ctx.addFunds(coins, 'band');
    ps.counters[COINS_READY_ROUND] = round + coins;
  } else if (id === 'support') {
    const ctx = makeCtx(ps.m, ps, { kind: 'band', key: 'band:squad-command', bandId: ps.bandId }, 'onGain');
    triggerGainEffects(ctx, ctx.piece(uid));
  } else {
    const result = ps.refresh(() => {
      const ctx = makeCtx(ps.m, ps, { kind: 'band', key: 'band:squad-command', bandId: ps.bandId }, 'onRefresh');
      preferBondInShop(ctx, 'yanShip', 1);
    });
    if (!result.ok) return result;
  }
  draft.used++;
  ps.dirty();
  return OK;
}

export function playFollowerCommand(ps) {
  if (currentDraft(ps)?.round !== ps.m.round) return;
  const state = squadCommandView(ps);
  if (state?.choices) {
    const choice = state.choices.find(command => command.id === 'coins')
      || state.choices.find(command => command.kind === 'target' && targetsFor(ps, command.id).length)
      || state.choices.find(command => command.kind === 'passive')
      || state.choices.find(command => command.kind === 'click')
      || state.choices[0];
    if (!choice || !pickSquadCommand(ps, choice.id, state.round).ok) return;
  }
  const command = squadCommandView(ps)?.current;
  if (!command?.usable) return;
  if (command.id === 'fire' && command.cost > 0 && ps.funds < command.cost + 4) return;
  useSquadCommand(ps, command.id, ps.m.round, command.targets[0]);
}
