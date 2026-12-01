import { useEffect, useRef, useState } from '../../vendor/hooks.module.js';
import { html } from './components.js';
import { actions } from './gameActions.js';

const TARGETS = { color: 0x7dc5af, fill: 0.23, line: 2, group: 'squad-command' };

export function SquadCommand({ state, editable, view, pieces, confirmTarget }) {
  const command = state.current;
  const [armed, setArmed] = useState(false);
  const [cursor, setCursor] = useState(null);
  const highlighting = armed || !!cursor;
  const gesture = useRef(null);
  const busy = useRef(false);
  const usable = editable && !!command?.usable;

  const clear = () => {
    gesture.current = null;
    setArmed(false);
    setCursor(null);
  };

  const useOn = async (uid) => {
    if (!usable || busy.current || (command.kind === 'target' && !command.targets.includes(uid))) return;
    clear();
    busy.current = true;
    try {
      const target = command.kind === 'target' ? await confirmTarget(command, uid) : {};
      if (target) await actions.squadUse(command.id, state.round, uid, target.replaceUid);
    } finally {
      busy.current = false;
    }
  };

  useEffect(clear, [state.round, command?.id, usable, view]);
  useEffect(() => {
    if (!view || !usable || !highlighting) return;
    const tiles = command.targets.flatMap(uid => {
      const piece = pieces?.get(uid);
      return piece?.area === 'board' ? [[piece.row, piece.col]] : [];
    });
    view.highlightTiles(tiles, TARGETS);
    return () => view.highlightTiles([], TARGETS);
  }, [view, usable, highlighting, command?.targets, pieces]);
  useEffect(() => {
    if (!view || !armed || !usable) return;
    const off = view.on('pieceClick', evt => {
      if (!evt?.detail && evt?.button !== 2) useOn(evt?.uid);
    });
    const escape = evt => { if (evt.key === 'Escape') clear(); };
    window.addEventListener('keydown', escape);
    return () => { off(); window.removeEventListener('keydown', escape); };
  }, [view, armed, usable, command, state.round]);

  if (state.choices?.length) {
    const label = state.source === 'dice' ? '投机骰子' : '追随者们';
    return html`<div class="squad-command squad-command--choice" aria-label=${label}>
      <span class="squad-command__label">${label} · ${state.choices.length} 选 1</span>
      ${state.choices.map(choice => html`<button key=${choice.id} type="button" title=${choice.text} onKeyDown=${evt => { if (evt.key === ' ') evt.stopPropagation(); }}
        disabled=${!editable} onClick=${() => actions.squadPick(choice.id, state.round)}>${choice.name}</button>`)}
    </div>`;
  }
  if (!command) return null;

  const startDrag = evt => {
    if (!usable || evt.button !== 0 || busy.current || gesture.current) return;
    const button = evt.currentTarget;
    button.setPointerCapture(evt.pointerId);
    gesture.current = { id: evt.pointerId, x: evt.clientX, y: evt.clientY, moved: false, wasArmed: armed };
    setArmed(false);
    setCursor({ x: evt.clientX, y: evt.clientY });
  };
  const moveDrag = evt => {
    const active = gesture.current;
    if (!active || active.id !== evt.pointerId) return;
    active.moved ||= Math.hypot(evt.clientX - active.x, evt.clientY - active.y) > 5;
    if (!active.moved) return;
    const uid = view?.pickPieceUid(evt.clientX, evt.clientY);
    setCursor({ x: evt.clientX, y: evt.clientY, valid: command.targets.includes(uid) });
  };
  const finishDrag = evt => {
    const active = gesture.current;
    if (!active || active.id !== evt.pointerId) return;
    clear();
    if (!usable) return;
    if (active.moved) useOn(view?.pickPieceUid(evt.clientX, evt.clientY));
    else setArmed(!active.wasArmed);
  };
  const shortcut = evt => {
    if (evt.key === ' ') evt.stopPropagation();
  };
  const status = command.status || (armed ? '选择一名干员' : command.kind === 'passive' ? '自动触发' : '');
  const remaining = html`<small>${command.cost ? `${command.cost} 资金 · ` : ''}${command.remaining} 次</small>`;

  return html`<div class="squad-command" aria-label="分队指令">
    ${command.kind === 'passive'
      ? html`<span class="squad-command__passive" title=${command.text}>${command.name}${remaining}</span>`
      : command.kind === 'target'
        ? html`<button type="button" class="squad-command__drag" title=${command.text} disabled=${!usable}
          aria-pressed=${armed} onKeyDown=${shortcut}
          onClick=${evt => { if (evt.detail === 0) setArmed(!armed); }}
          onPointerDown=${startDrag} onPointerMove=${moveDrag} onPointerUp=${finishDrag}
          onPointerCancel=${clear} onLostPointerCapture=${() => { if (gesture.current) clear(); }}>
          ${command.name}${remaining}
        </button>`
        : html`<button type="button" title=${command.text} disabled=${!usable} onKeyDown=${shortcut} onClick=${() => useOn()}>
          ${command.name}${remaining}
        </button>`}
    ${status ? html`<span class="squad-command__status" role="status">${status}</span>` : null}
    ${cursor ? html`<span class=${`squad-command__aim${cursor.valid ? ' is-valid' : ''}`} aria-hidden="true"
      style=${{ left: cursor.x, top: cursor.y }}>${command.name}</span>` : null}
  </div>`;
}
