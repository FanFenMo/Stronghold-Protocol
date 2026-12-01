import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DATA, makeMatch } from './harness.js';
import { GameData } from '../../server/match/gamedata.js';
import { bondSnapshot } from '../../server/match/bondsMeta.js';
import { buildBattleSpec, createBattleFromSpec, compactResult } from '../../server/sim/spec.js';
import { validateClientResult } from '../../server/match/fields.js';
import { helperStats, helperOrder } from '../../server/match/unite.js';

const IDS = ['maniShip', 'emptyShip', 'soloShip', 'suntShip'];
const gd = new GameData(DATA, 'mode_multi_normal');
const bonds = () => Object.fromEntries(IDS.map((id) => [id, { count: 2, active: true, tier: 1, layers: 20 }]));

test('no-stack bonds remain active while ignoring saved, prep and pending layers', () => {
  const h = makeMatch({ mode: 'solo', humans: 1, fake: true }).start();
  try {
    h.toPrep(1);
    const ps = h.ps('p_0');
    for (const id of IDS) {
      assert.equal(gd.bond(id).noStack, true, id);
      ps.bondCountBonus[id] = gd.bond(id).thresholds[0];
      ps.layers[id] = 50;
    }
    ps.bondCountBonus.deputShip = 2;
    ps.recompute();
    for (const id of IDS) {
      assert.equal(ps.bonds[id].active, true);
      assert.equal(ps.layers[id], undefined, 'recompute removes a stale balance');
      assert.equal(ps.addLayers(id, 8, { requireActive: true }), 0);
      assert.equal(ps.addLayers(id, 8, { requireActive: false }), 0);
    }
    h.m.dispatch(ps, 'onPrepEnd', { round: 1 });
    for (const id of IDS) assert.equal(ps.layers[id], undefined, '助力 skips no-stack bonds');
    ps.pendingLayerGains = Object.fromEntries(IDS.map((id) => [id, 9]));
    for (const id of IDS) {
      assert.equal(ps.bondsView()[id].layers, 0);
      assert.equal(bondSnapshot(ps.bonds)[id].layers, 0, 'battle input starts these bonds at zero');
    }
  } finally { h.m.dispose(); }
});

test('no-stack gains skip simulator hooks, events and results', () => {
  const spec = buildBattleSpec({ stageId: 'act2autochess_m01', timeLimit: 1, content: 'none',
    players: [{ playerId: 'p_0', units: [], bonds: bonds() }], flags: { layerGainsEnabled: true } });
  const b = createBattleFromSpec(spec, DATA, { quiet: true });
  const calls = [];
  b.on('layerGain', (c) => calls.push(c.bondId));
  for (const id of IDS) {
    assert.equal(b.getPlayer('p_0').bonds[id].layers, 0);
    assert.equal(b.addLayers('p_0', id, 4), 0);
    assert.equal(b.getPlayer('p_0').bonds[id].layers, 0);
  }
  assert.deepEqual(calls, []);
  assert.deepEqual(b.drainEvents().filter((e) => e[0] === 'layer'), []);
  b.forceEnd();
  assert.deepEqual(b.result().perPlayer.p_0.layerGains, {});
});

test('client validation rejects positive no-stack gains and malformed values', () => {
  const spec = buildBattleSpec({ stageId: 'act2autochess_m01', timeLimit: 1, content: 'none',
    players: [{ playerId: 'p_0', units: [], bonds: bonds() }], flags: { layerGainsEnabled: true } });
  const b = createBattleFromSpec(spec, DATA, { quiet: true });
  for (const id of IDS) b.addLayers('p_0', id, 4);
  b.forceEnd();
  const raw = compactResult(b.result());
  assert.equal(validateClientResult(spec, raw, { gd }).ok, true);
  for (const value of [4, -1, '4', null, {}, 1000]) {
    const forged = structuredClone(b.result());
    forged.perPlayer.p_0.layerGains.soloShip = value;
    assert.equal(validateClientResult(spec, forged, { gd }).ok, false, JSON.stringify(value));
  }
});

test('settlement ignores no-stack gains and keeps ordinary gains', () => {
  const h = makeMatch({ mode: 'solo', humans: 1, fake: true,
    script: () => ({ layerGains: { p_0: { soloShip: 12, suntShip: 9, yanShip: 3 } } }) }).start();
  try {
    h.toPrep(1);
    h.m.handle('p_0', { t: 'g.ready', ready: true });
    h.toPrep(2);
    assert.equal(h.ps('p_0').layers.soloShip, undefined);
    assert.equal(h.ps('p_0').layers.suntShip, undefined);
    assert.equal(h.ps('p_0').layers.yanShip, 3);
  } finally { h.m.dispose(); }
});

test('no-stack layers do not contribute to unite pair ordering', () => {
  const player = (id, seat, layers) => ({ playerId: id, seat, deployCount: 1, board: new Map(),
    layers: { soloShip: layers, suntShip: 999 }, bonds: {
      soloShip: { active: true, layers }, suntShip: { active: false, layers: 999 },
    } });
  const a = player('p_0', 0, 5), b = player('p_1', 1, 8), m = { gd }, results = new Map();
  assert.equal(helperStats(m, b, results).layers, 0);
  assert.deepEqual(helperOrder(m, [a, b], results).map((p) => p.playerId), ['p_0', 'p_1']);
});
