import { URSUS_BOND, URSUS_THRESHOLDS } from '../shared/ursus.js';

// Base and elite stats, tiers and roles are cross-checked against upstream 4c623070's
// act3autochess-v3_1 data. Skill descriptions and battle profiles are local.
const ROSTER = [
  { key: 'branch', charId: 'char_4207_branch', name: '折桠', tier: 1, role: 'guard', bonds: ['indomShip'], skill: '前线固守', rule: '提高攻防，坚守通道。', vitals: [[2849,637,392,10,31,3,1.6],[3824,792,528,10,33,3,1.6]], timing: [24,22,0,3,15] },
  { key: 'leto', charId: 'char_194_leto', name: '烈夏', tier: 1, role: 'lord', bonds: [], skill: '并肩突击', rule: '开战获得临时盟约层数。技能期间可同时攻击两名敌人。', vitals: [[1707,548,297,10,17,2,1.3],[2098,697,376,10,17,2,1.3]], timing: [43,35,9,12,25] },
  { key: 'glassb', charId: 'char_195_glassb', name: '真理', tier: 2, role: 'slow', bonds: [], skill: '缓速解读', rule: '提高攻击力，同时攻击并使至多三名敌人减速。', vitals: [[991,436,84,15,13,1,1.9],[1279,513,99,20,13,1,1.9]], timing: [50,50,10,20,22,25] },
  { key: 'turdus', charId: 'char_4224_turdus', name: '乌啾', tier: 3, role: 'medic', bonds: ['docShip'], skill: '接力救护', rule: '为范围内受伤最重的两名干员提供持续治疗。', vitals: [[1419,376,140,0,16,1,2.85],[1757,480,166,0,16,1,2.85]], timing: [42,39,30,30,10,12] },
  { key: 'alga', charId: 'char_4245_alga', name: '奥尔佳', tier: 3, role: 'instructor', bonds: ['skillfulShip'], skill: '巡线指导', rule: '提高攻击力，命中后短暂激励距离最近的其他干员。', vitals: [[1431,563,353,0,14,2,1.05],[1997,660,424,0,14,2,1.05]], timing: [32,30,10,15,15] },
  { key: 'helage', charId: 'char_188_helage', name: '赫拉格', tier: 4, role: 'duelist', bonds: ['raidShip'], skill: '坚决反击', rule: '提高攻击力与物理闪避，近战命中回复生命。', vitals: [[2868,658,283,0,24,1,1.2],[3732,799,317,0,24,1,1.2]], timing: [32,29,5,10,11,12] },
  { key: 'veen', charId: 'char_4226_veen', name: '维伊', tier: 4, role: 'mystic', bonds: ['arcaneShip'], skill: '折返共振', rule: '提高攻击速度，法术攻击向附近的一名敌人折返。', vitals: [[1215,1142,108,20,24,1,3],[1484,1405,117,20,24,1,3]], timing: [57,51,22,24,18,21] },
  { key: 'headb2', charId: 'char_1051_headb2', name: '怒潮凛冬', tier: 5, role: 'hammer', bonds: ['miraShip'], skill: '冲锋号令', rule: '提高自身攻防，攻击溅射，并为近处的乌萨斯干员提高攻击力。', vitals: [[2301,1100,346,0,18,2,1.8],[2981,1297,408,0,18,2,1.8]], timing: [57,53,20,24,16] },
  { key: 'tocka', charId: 'char_4244_tocka', name: '冻河', tier: 5, role: 'ranger', bonds: ['swiftShip'], skill: '递进援护', rule: '进入援护状态，攻击短暂眩晕敌人。为范围内一名队友提供屏障。该队友开启技能时，将屏障和技力交给下一名合适的队友。', vitals: [[1315,704,198,10,15,1,2.1],[1562,795,216,10,15,1,2.1]], timing: [27,25,10,10,20] },
  { key: 'oxi', charId: 'char_4247_oxi', name: '塔露拉', tier: 6, role: 'primal', bonds: ['arcaneShip'], skill: '余烬推进', rule: '前方形成热区，周期性造成法术伤害。持续后半段扩大范围。作为乌萨斯成员在场时，击倒额外获得临时层数。', vitals: [[2415,778,361,10,21,2,1.2],[2743,866,403,10,21,2,1.2]], timing: [45,45,38,38,36] },
];

const FORWARD = [[0,0],[0,1]];
const WIDE = [[1,-1],[1,0],[1,1],[1,2],[0,-1],[0,0],[0,1],[0,2],[-1,-1],[-1,0],[-1,1],[-1,2]];
const LONG = [[1,0],[1,1],[1,2],[0,0],[0,1],[0,2],[0,3],[-1,0],[-1,1],[-1,2]];
// Profession, subclass, label, position, damage, range and air targeting.
const ROLES = {
  guard: ['TANK', 'unyield', '不屈者', 'MELEE', 'phys', [[0, 0]], false],
  lord: ['WARRIOR', 'lord', '领主', 'MELEE', 'phys', [[1, 0], [1, 1], ...FORWARD, [0, 2], [0, 3], [-1, 0], [-1, 1]], true],
  slow: ['SUPPORT', 'slower', '凝滞师', 'RANGED', 'arts', WIDE, true],
  medic: ['MEDIC', 'chainhealer', '链愈师', 'RANGED', 'heal', WIDE, false],
  instructor: ['WARRIOR', 'instructor', '教官', 'MELEE', 'phys', [...FORWARD, [0, 2]], false],
  duelist: ['WARRIOR', 'musha', '武者', 'MELEE', 'phys', FORWARD, false],
  mystic: ['CASTER', 'mystic', '秘术师', 'RANGED', 'arts', [...LONG, [1, 3], [-1, 3]].filter(([r, c]) => r === 0 || c !== 0), true],
  hammer: ['WARRIOR', 'hammer', '撼地者', 'MELEE', 'phys', FORWARD, false],
  ranger: ['SUPPORT', 'supportiveranger', '游击手', 'RANGED', 'phys', [...LONG, [2, 0], [2, 1], [-2, 0], [-2, 1]], true],
  primal: ['WARRIOR', 'primguard', '本源近卫', 'MELEE', 'phys', FORWARD, false],
};

const DESC = '三人时提升攻击和生命，击倒使盟约在本场作战临时成长。六人时提高击倒层数，延后结算部分伤害，并对阻挡的敌人持续造成法术伤害。';
const GARRISONS = {
  branch: rank => `结算时，最多将${rank * 2}层乌萨斯临时层数转为固定层数。`,
  leto: rank => `开战时为已激活的乌萨斯增加${rank * 4}层临时层数。`,
  glassb: () => '招募价格为1。',
  turdus: rank => `结算时，每名计入乌萨斯人数的成员可转化${rank}层临时层数。`,
  helage: rank => `部署时，为已激活的乌萨斯与突袭各增加${rank * 4}层，每场每种至多${rank * 12}层。`,
  veen: rank => `乌萨斯激活时，每${3 - rank}层提高1点攻击速度。`,
  headb2: rank => `乌萨斯激活时，乌萨斯与奇迹合计每10层提高${rank}%攻击力及每秒${rank / 10}点技力回复。`,
  tocka: rank => `攻击范围内的敌人被击倒时，给已激活的乌萨斯与迅捷各增加${rank}层，每场每种至多${rank * 16}层。`,
  oxi: rank => `在场时，乌萨斯成员击倒敌人额外获得${rank * 2}层临时层数。`,
};

export function applyUrsusRoster(files) {
  const effectId = 'bondeffect_ursus';
  const members = ROSTER.map(({ key }) => `chess_ursus_${key}_a`);
  files.bonds[URSUS_BOND] = {
    bondId: URSUS_BOND, name: '乌萨斯', identifier: 70, weight: 10,
    isCore: true, bondType: 'SEASON', activeType: 'BATTLE', countMode: 'BOARD',
    activeCount: 3, thresholds: [...URSUS_THRESHOLDS], phaseCounts: [...URSUS_THRESHOLDS],
    phaseType: 'PEOPLE_COUNT', maxCount: null, countsHand: false, countsGoldenOnly: false, noStack: false,
    thresholdTemplate: 'count_threshold_upward', iconId: 'icon_ursusShip', powerIdList: [],
    desc: DESC, descRaw: DESC, effectId, effectName: '乌萨斯', effectDesc: DESC, effectDescRaw: DESC,
    members, visibleMembers: [...members], layerMilestones: [], effectDescParams: [], bb: {}, buffs: [],
  };
  files.effects[effectId] = { effectId, name: '乌萨斯', desc: DESC, descRaw: DESC, buffs: [] };

  for (const [i, op] of ROSTER.entries()) {
    const baseId = members[i], goldenId = baseId.replace(/_a$/, '_b');
    const bonds = [URSUS_BOND, ...op.bonds.filter(id => files.bonds[id])];
    const [profession, subProfessionId, subProfessionName, position, dmgType, rangeGrid, canHitFly] = ROLES[op.role];
    for (const [rank, vitals] of op.vitals.entries()) {
      const [maxHp, atk, def, res, cost, blockCnt, bat] = vitals;
      const isGolden = rank === 1;
      const chessId = isGolden ? goldenId : baseId;
      const [spCost, eliteCost, initSp, eliteSp, duration, eliteDuration = duration] = op.timing;
      const skillId = `skill_ursus_${op.key}`;
      const level = isGolden ? 7 : 4;
      const price = files.config.economy.chessPrice[op.tier];
      const ranged = position === 'RANGED' || canHitFly;
      const phase = isGolden || op.tier >= 3 ? 2 : 1;
      const combatLevel = isGolden ? [50, 55, 60][Math.min(op.tier, 3) - 1] : phase === 1 ? 50 + 5 * op.tier : 1;
      const garrisonText = GARRISONS[op.key]?.(rank + 1);
      const garrisonId = `garrison_ursus_${op.key}_${isGolden ? 'b' : 'a'}`;
      if (garrisonText) {
        files.garrisons[garrisonId] = {
          garrisonId, desc: garrisonText, descRaw: garrisonText, eventType: 'IN_BATTLE',
          eventTypeDesc: '作战能力', eventTypeIcon: 'icon_battle', effectKey: `ursus_${op.key}`,
          owners: [chessId], bb: {}, bbStr: {},
        };
      }
      const skill = {
        skillId, name: op.skill, desc: op.rule, descRaw: op.rule, index: 0, level,
        skillType: 'MANUAL', durationType: 'NONE', duration: isGolden ? eliteDuration : duration,
        spType: 'INCREASE_WITH_TIME', spCost: isGolden ? eliteCost : spCost, initSp: isGolden ? eliteSp : initSp,
        maxChargeTime: 1, increment: 1, trigger: { rule: 'SP_FULL' }, bb: {}, bbStr: {}, isDefault: true,
      };
      files.chess[chessId] = {
        chessId, baseId, goldenId, isGolden, upgradeChessId: isGolden ? null : goldenId,
        tier: op.tier, name: op.name, charId: op.charId, nationId: 'ursus', rarity: op.tier <= 3 ? 5 : 6,
        identifier: 31000 + i * 2 + rank, shopSortId: 140 + i, visible: true, chessType: 'NORMAL',
        isHidden: false, isDiy: false, price: op.key === 'glassb' ? 1 : price[isGolden ? 'golden' : 'normal'],
        sellPrice: 1, upgradeNum: 3, status: { phase, level: combatLevel, skillLevel: level, equipLevel: 0 },
        profession, subProfessionId, subProfessionName, position, dmgType, rangeGrid, canHitFly, bonds,
        attackKind: dmgType === 'heal' ? 'heal' : ranged ? 'ranged' : 'melee',
        projectile: dmgType === 'heal' ? 'orb' : ranged ? (dmgType === 'phys' ? 'arrow' : 'bolt') : 'none',
        stats: { maxHp, atk, def, res, cost, blockCnt, bat, aspd: 100, respawnTime: 70, spRecovery: 1, deployLimit: 1 },
        skill, skills: [skill], talents: [], tokens: [], garrisonIds: garrisonText ? [garrisonId] : [], module: null,
        assets: { avatar: op.charId, portrait: `${op.charId}_1`, spine: op.charId },
      };
    }
    for (const id of bonds.slice(1)) {
      const bond = files.bonds[id];
      if (!bond.members.includes(baseId)) bond.members.push(baseId);
      if (!bond.visibleMembers.includes(baseId)) bond.visibleMembers.push(baseId);
    }
  }
}
