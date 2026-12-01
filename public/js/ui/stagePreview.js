import { GEO } from '../../../shared/constants.js';
import { html } from './components.js';

const TILE_LABELS = {
  tile_start: '敌方起点',
  tile_end: '防守目标',
  tile_telin: '传送入口',
  tile_telout: '传送出口',
};

export function StagePreview({ stage }) {
  if (!Array.isArray(stage?.rows) || !stage.tiles) return null;
  const { r0, r1, c0, c1 } = GEO.NORMAL_RECT;
  const cells = [];
  for (let r = r1; r >= r0; r--) {
    for (let c = c0; c <= c1; c++) {
      const tile = stage.tiles[stage.rows[r]?.[c]];
      const label = TILE_LABELS[tile?.tileKey] || (tile?.buildable !== 'NONE' && tile
        ? tile.height === 'HIGH' ? '高台' : '部署格' : tile?.groundPassable ? '通道' : '不可通行');
      const kind = tile?.tileKey === 'tile_start' ? 'start' : tile?.tileKey === 'tile_end' ? 'end'
        : TILE_LABELS[tile?.tileKey] ? 'portal' : label === '高台' ? 'high' : label === '部署格' ? 'deploy'
          : label === '通道' ? 'road' : 'closed';
      cells.push(html`<span key=${`${r},${c}`} class=${`stage-preview__cell is-${kind}`} title=${label}></span>`);
    }
  }
  return html`<div class="stage-preview" role="img" aria-label=${`${stage.name || '本局战场'}的普通战斗场地`}>
    <div class="stage-preview__grid" style=${{ gridTemplateColumns: `repeat(${c1 - c0 + 1}, minmax(0, 1fr))` }}>${cells}</div>
    <div class="stage-preview__legend"><span>敌方起点</span><span>防守目标</span><span>可部署</span></div>
  </div>`;
}
