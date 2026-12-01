export default {
  chess_custom_rivet_guard_a: (bb) => ({
    skill: {
      kind: 'duration',
      duration: 7,
      mods: { defPct: bb.def, aspd: bb.attack_speed },
      onStart({ battle, unit }) {
        battle.fx('buff', { x: unit.x, y: unit.y, id: unit.id });
      },
    },
  }),
};
