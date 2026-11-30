const DESCRIPTION = '【不稳定要素】从第4回合起可把突变细胞拖给一名干员。战斗结算后，该干员变为高一阶的随机干员（最高六阶），突变细胞返回整备区。';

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
}
