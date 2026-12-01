import { useState } from '../../vendor/hooks.module.js';
import { html, Button } from './components.js';
import { UnitThumb } from './gameComponents.js';
import { supportCatalog, EMPTY_SUPPORT_OPERATORS, SUPPORT_LIMIT } from '../../../shared/supportOperators.js';

export function SupportRoster({ records, selection = EMPTY_SUPPORT_OPERATORS, onChange, locked = false, onSave, dirty, renderDetail }) {
  const catalog = supportCatalog(records);
  const [tier, setTier] = useState(5);
  const [focus, setFocus] = useState(null);
  const chosen = new Set([...selection[5], ...selection[6]].map(id => records.find(c => c.chessId === id)?.charId));
  const shown = catalog.find(c => c.charId === focus) || catalog[0];
  const current = shown && records.find(c => c.chessId === shown.supportVariants?.[tier]);
  const remove = id => onChange({ ...selection, [tier]: selection[tier].filter(x => x !== id) });
  const add = id => onChange({ ...selection, [tier]: [...selection[tier], id] });
  const canAdd = c => !!c.supportVariants?.[tier] && !chosen.has(c.charId) && selection[tier].length < SUPPORT_LIMIT;
  return html`<main class="lo-support" data-testid="support-roster">
    <p>选入的外援进入对应档位的商店和奖励池。同一干员只占一个档位。</p>
    <div class="lo-support__tabs">
      ${[5, 6].map(n => html`<${Button} key=${n} data-testid=${`support-tier-${n}`} active=${tier === n} onClick=${() => setTier(n)}>
        ${n === 5 ? '五本' : '六本'} ${selection[n].length}/${SUPPORT_LIMIT}
      <//>`)}
      <${Button} variant="secondary" disabled=${locked || !selection[tier].length} onClick=${() => onChange({ ...selection, [tier]: [] })}>清空本档<//>
      <${Button} variant="primary" data-testid="support-save" disabled=${!dirty || locked} onClick=${onSave}>保存编队<//>
    </div>
    <div class="lo-support__editor">
    <div class="lo-support__catalog" aria-label=${tier === 5 ? '五本外援' : '六本外援'}>
      ${catalog.map(c => html`<article key=${c.charId} class="lo-support__card" data-support-char=${c.charId}>
        <button type="button" class="lo-support__focus" aria-pressed=${shown?.charId === c.charId} onClick=${() => setFocus(c.charId)}>
          <${UnitThumb} id=${c.supportVariants?.[tier] || c.chessId} /><strong>${c.name}</strong>
        </button>
        <label class="lo-support__check">
          <input type="checkbox" data-testid=${`support-add-${tier}-${c.charId}`} checked=${selection[tier].includes(c.supportVariants?.[tier])}
            disabled=${locked || !(canAdd(c) || selection[tier].includes(c.supportVariants?.[tier]))}
            onChange=${e => e.currentTarget.checked ? add(c.supportVariants[tier]) : remove(c.supportVariants[tier])} />
          ${selection[tier].includes(c.supportVariants?.[tier]) ? '已选' : chosen.has(c.charId) ? '已在另一档' : '选入本档'}
        </label>
      </article>`)}
    </div>
    ${current && renderDetail ? renderDetail(current, selection[tier].includes(current.chessId), canAdd(shown)) : null}
    </div>
  </main>`;
}
