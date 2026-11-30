// New enemies use the current fork's battlefields. The leader HP pools use
// act3autochess-v3_1's four shared difficulties as their balance reference.
const DIFFICULTIES = ['FUNNY', 'NORMAL', 'HARD', 'ABYSS'];
const LEADERS = [
  [11, 'foundry', '巡炉机枢', false, [239400, 798000, 1995000, 3325000], 720, 950, 25],
  [12, 'weaver', '霜帷巢主', false, [298800, 996000, 2490000, 4150000], 775, 650, 35],
  [13, 'current', '回流鳍兽', false, [151200, 504000, 1260000, 2100000], 750, 600, 30],
  [14, 'foundry', '巡炉机枢', true, [376200, 1254000, 3135000, 5225000], 835, 1150, 30],
  [15, 'weaver', '霜帷巢主', true, [567720, 1892400, 4731000, 7885000], 900, 730, 40],
  [16, 'current', '回流鳍兽', true, [444600, 1482000, 3705000, 6175000], 865, 675, 35],
  [17, 'ram', '玄砾巨兽', false, [140400, 468000, 1170000, 1950000], 655, 700, 25],
];

const POWERS = {
  foundry: '储能时得到护盾，随后瞄准前线干员释放熔炉冲击。',
  weaver: '在干员密集处铺开霜帷，造成三次法术伤害并减缓攻击。',
  current: '锁定一名干员释放电流，向附近干员传导，后续跳跃伤害递减。',
  ram: '行进时甲壳减伤。停下后向阻挡者所在位置发起震荡。',
};

const FACTIONS = [
  { type: 'CRITIC', key: 'lancer', name: '裂盾突击手', title: '致命', rule: '每次被新目标阻挡后，为下一击蓄力。', atk: 450, hp: 6600 },
  { type: 'REBORN', key: 'husk', name: '冻壳再生体', title: '复苏', rule: '首次倒下后重组，以部分生命复苏。', atk: 330, hp: 5800 },
];

function makeEnemy(key, name, rank, stats, abilities) {
  return {
    key, name, level: 0, rank, applyWay: 'MELEE', iconId: key, spine: key,
    stats: { aspd: 100, bat: 2.2, lpr: 1, moveSpeed: 0.85, rangeRadius: 0,
      blockCnt: 1, massLevel: 2, motion: 'WALK', dmgType: 'phys', ...stats },
    abilities: abilities.map(text => ({ text, textRaw: text, format: 'NORMAL' })),
    summons: [], isFlyEnemy: false, notCountInTotal: false, tokenOnly: false,
    acTypes: [], beFactor: 1, attrPower: stats.maxHp + stats.atk * 5,
  };
}

export function applyUrsusEnemies(files) {
  for (const [i, faction] of FACTIONS.entries()) {
    const { type, key, name, title, rule, atk, hp } = faction;
    const pool = [];
    for (const half of [1, 2]) {
      const id = `enemy_ursus_${key}_${half}`;
      const rank = half === 1 ? 'NORMAL' : 'ELITE';
      files.enemies[id] = makeEnemy(id, half === 1 ? name : `${name}·精锐`, rank,
        { maxHp: hp * half, atk: Math.round(atk * (half === 1 ? 1 : 1.45)), def: 150 * half, res: 15 }, [rule]);
      files.enemies[id].acTypes = [type];
      files.factions.entries[id] = {
        key: id, type, firstHalf: half === 1, weight: 10, fly: false, inactiveIn: [],
        N: [{ key: 'enemy_1422_lrsldr' }], E: [{ key: 'enemy_1427_lrnazg' }],
      };
      pool.push(id);
    }
    files.factions.types[type] = {
      type, name: `特训敌人·${title}`, desc: rule, icon: `ursus_${key}`, sortId: 8 + i,
      involveRandom: true, count: 3, weight: 3, showEnemyId: pool[0], pool, entries: [...pool],
    };
  }

  for (const [index, kind, name, hidden, hp, atk, def, res] of LEADERS) {
    const bossId = `boss_${index}`;
    const enemyKey = `enemy_ursus_${kind}${hidden ? '_core' : ''}`;
    const lpr = 2, weight = hidden ? 25 : 5;
    const displayName = hidden ? `${name}·核心` : name;
    const abilities = [POWERS[kind], ...(hidden ? ['进入第二阶段后缩短技能间隔。'] : [])];
    files.enemies[enemyKey] = makeEnemy(enemyKey, displayName, 'BOSS', {
      maxHp: hp[0], atk, def, res, lpr, blockCnt: kind === 'ram' ? 2 : 1, massLevel: 9,
      dmgType: kind === 'current' ? 'arts' : 'phys', bat: 4.25, moveSpeed: kind === 'ram' ? 0.85 : 0.62,
      immunities: { stun: true, frozen: true, sleep: true },
    }, abilities);
    const templates = {}, escortsByTemplate = {};
    const sourceBoss = files.bosses[hidden ? 'boss_8' : kind === 'ram' ? 'boss_5' : 'boss_6'];
    const bloodPoint = Object.fromEntries(DIFFICULTIES.map((difficulty, i) => [difficulty, hp[i]]));
    for (const [modeId, mode] of Object.entries(files.config.modes)) {
      const weights = hidden ? mode.hiddenBossWeights : mode.bossWeights;
      const slot = sourceBoss.templates[modeId];
      if (!slot || !weights?.[sourceBoss.bossId]) continue;
      const round = mode.rounds[slot.round];
      const source = files.waves[slot.template];
      const id = `ursus_${bossId}${source.solo ? '_s' : ''}`;
      if (!Object.hasOwn(escortsByTemplate, id)) {
        const wave = structuredClone(source);
        const replaceBoss = spawn => spawn.tag === 'boss' ? { ...spawn, key: enemyKey } : spawn;
        wave.id = id;
        wave.bossId = bossId;
        wave.spawns = wave.spawns.filter(spawn => spawn.tag !== 'part').map(replaceBoss);
        wave.totalCount = wave.spawns.reduce((n, spawn) => n + (spawn.unharmful ? 0 : spawn.count), 0);
        const mirror = wave.branches.boss_battle_multi_player;
        wave.branches = mirror ? { boss_battle_multi_player: mirror.map(group => group.map(replaceBoss)) } : {};
        wave.overrides = {};
        wave.usedBy = [];
        files.waves[id] = wave;
        escortsByTemplate[id] = structuredClone(sourceBoss.escortsByTemplate[slot.template] || []);
      }
      files.waves[id].usedBy.push({ modeId, round: slot.round, bossId });
      round.bossTemplates[bossId] = id;
      weights[bossId] = weight;
      templates[modeId] = { round: slot.round, template: id };
    }
    files.bosses[bossId] = { bossId, enemyKey, name: displayName, sortId: index, weight, hidden, bloodPoint, lpr,
      templates, escortsByTemplate, parts: [], abilities };
  }
}
