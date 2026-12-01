import { SQUAD_DICE_ID } from '../shared/strategies.js';
import { contentHash } from './assets/manifest.mjs';

const DESCRIPTION = '【不稳定要素】从第4回合起可把突变细胞拖给一名干员。战斗结算后，该干员变为高一阶的随机干员（最高六阶），突变细胞返回整备区。';
const RIVET = 'chess_custom_rivet_guard_a';
const RIVET_ELITE = 'chess_custom_rivet_guard_b';
const RIVET_ART = '/img/bands/rivet-guard.png';
const RIVET_NAME = '暴躁铁皮';

export function applySquadAssets(assets) {
  Object.assign(assets.bands, {
    band_random: '/img/bands/followers.png',
    band_bonus: '/img/bands/encore.png',
    band_field_engineers: RIVET_ART,
  });
  assets.chars.custom_rivet_guard = { avatar: RIVET_ART, portrait: RIVET_ART };
  if (assets.stats) {
    assets.stats.bands = Object.keys(assets.bands).length;
    assets.stats.chars = Object.keys(assets.chars).length;
  }
  if (assets.hash) {
    const { version, hash, generator, stats, ...body } = assets;
    assets.hash = contentHash(body);
  }
}

function addRivetGuard(files) {
  for (const isGolden of [false, true]) {
    const id = isGolden ? RIVET_ELITE : RIVET;
    const defense = isGolden ? 0.55 : 0.35;
    const attackSpeed = isGolden ? 40 : 25;
    const desc = `持续 7 秒，自身防御力提高 ${Math.round(defense * 100)}%，攻击速度提高 ${attackSpeed}。`;
    const skill = {
      skillId: 'skill_rivet_pressurize', iconId: 'skill_rivet_pressurize', name: '稳压作业', desc, descRaw: desc, level: isGolden ? 7 : 4,
      skillType: 'MANUAL', durationType: 'NONE', duration: 7, spType: 'INCREASE_WITH_TIME', spCost: 20, initSp: 5,
      maxChargeTime: 1, increment: 1, trigger: { rule: 'DEFAULT', rawRule: 'DEFAULT' },
      bb: { def: defense, attack_speed: attackSpeed }, index: 0, rangeGrid: null, overrideTokenKey: null,
    };
    files.chess[id] = {
      chessId: id, baseId: RIVET, goldenId: RIVET_ELITE, isGolden, tier: 5, identifier: isGolden ? 91402 : 91401,
      isHidden: true, isDiy: false, isOriginal: true, visible: false, chessType: 'PRESET', charId: 'custom_rivet_guard', name: RIVET_NAME,
      rarity: 5, profession: 'TANK', subProfessionId: 'protector', subProfessionName: '铁卫', position: 'MELEE',
      bonds: ['emptyShip'], garrisonIds: [], price: 0, sellPrice: 0, upgradeNum: 3, upgradeChessId: isGolden ? null : RIVET_ELITE,
      equipSlotNum: isGolden ? 6 : 4, rangeGrid: [[0, 0], [0, 1]], dmgType: 'phys', attackKind: 'melee',
      projectile: 'none', canHitFly: false,
      status: { phase: isGolden ? 2 : 1, level: 1, skillLevel: isGolden ? 7 : 4, equipLevel: 0 },
      trait: { desc: '近战防御单位', descRaw: '近战防御单位', bb: {} },
      assets: { avatar: 'custom_rivet_guard', spine: 'custom_rivet_guard' },
      stats: {
        maxHp: isGolden ? 2750 : 1400, atk: isGolden ? 535 : 270, def: isGolden ? 465 : 210, res: 0,
        cost: 16, blockCnt: isGolden ? 3 : 2, bat: 1.4, aspd: 100, respawnTime: 65, spRecovery: 1,
        moveSpeed: 1, tauntLevel: 0, massLevel: 0,
      },
      skill, skills: [{ ...skill, isDefault: true }], tokens: [], talents: [],
    };
  }
  if (!files.bonds.emptyShip.members.includes(RIVET)) files.bonds.emptyShip.members.push(RIVET);
  addBand(files, {
    bandId: 'band_field_engineers', sortId: 47, name: '森蚺', title: '预制防线', hp: 22,
    text: `第 1、5、9 回合各获得一台${RIVET_NAME}。${RIVET_NAME}仅由该策略发放，普通形态可装备 4 件装备，精锐形态可装备 6 件。`,
    buffs: [1, 5, 9].map(round => ({
      key: 'preparation_start_gain_chess_from_round', bb: { round, count: 1 }, bbStr: { chess: RIVET, type: 'char' },
    })),
  });
}

function addBand(files, { bandId, sortId, name, title, hp, text, buffs = [] }) {
  const effectId = `aceffect_${bandId}`;
  const desc = `【${title}】${text}`;
  files.bands[bandId] = {
    bandId, sortId, name, iconId: `icon_${bandId.slice(5)}`, modeTypeList: ['SINGLE', 'MULTI'], totalHp: hp,
    effectId, effectName: title, desc, descRaw: desc, buffs, params: {}, victorCount: 3, rewardModulus: 1,
    unlockDesc: null, bondIds: [],
  };
  files.effects[effectId] = {
    effectId, effectType: 'BAND_INITIAL', name: title, desc, descRaw: desc, counterType: 'NONE', continuedRound: -1,
    decoIconId: null, enemyPrice: 0, buffs: buffs.map(b => ({ countType: 'NONE', ...b })), params: {},
  };
}

export function applySquadCommandData(files) {
  const quintus = files.bands.band_quintus;
  quintus.buffs[0].bb.round = 4;
  quintus.params.round = 4;
  quintus.desc = quintus.descRaw = DESCRIPTION;
  const effect = files.effects[quintus.effectId];
  effect.buffs[0].bb.round = 4;
  effect.params.round = 4;
  effect.desc = effect.descRaw = DESCRIPTION;

  addBand(files, {
    bandId: 'band_random', sortId: 45, name: '追随者们', title: '好多委托！', hp: 21,
    text: '每次进入休整期，从两个随机指令中选一个作为本回合指令。指令各自的使用限制继续生效。',
  });
  addBand(files, {
    bandId: 'band_bonus', sortId: 46, name: '复奏', title: '二重奏', hp: 24,
    text: '每回合首次合成精锐干员时，在原有晋升奖励之外再获得一份晋升奖励。',
    buffs: [{ key: 'squad_extra_promotion_reward', bb: {}, bbStr: {} }],
  });
  addRivetGuard(files);
  const dice = { effectId: SQUAD_DICE_ID, kind: 'ally', name: '投机骰子', desc: '从三个可用指令中选择一个，作为本局接下来使用的分队指令。', team: false };
  if (!files.choices.cards.tactic.some(card => card.effectId === SQUAD_DICE_ID)) files.choices.cards.tactic.push(dice);
  files.effects[SQUAD_DICE_ID] = {
    effectId: SQUAD_DICE_ID, effectType: 'BUFF_GAIN', name: dice.name, desc: dice.desc, descRaw: dice.desc,
    counterType: 'NONE', continuedRound: -1, buffs: [], params: {},
  };
}
