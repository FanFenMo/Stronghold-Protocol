import { html, Button, Modal } from './components.js';
import { useStore } from '../store.js';
import { voiceState, voiceRoom, joinVoice, leaveVoice, setVoiceVolume, toggleVoiceMic, resumePlayback } from '../roomVoice.js';

const openPanel = () => voiceState.set({ open: true });
const closePanel = () => voiceState.set({ open: false });
const peerStatus = { connecting: '连接中', connected: '已连通', failed: '连接失败' };

export function RoomVoiceButton() {
  const code = useStore(voiceRoom);
  const online = useStore(s => s.connection.status === 'online');
  const phase = useStore(s => s.phase, Object.is, voiceState);
  if (!code) return null;
  const label = phase === 'on' ? '队伍语音（已加入）' : '队伍语音';
  return html`<${Button} square=${true} size="sm" icon="mic" variant=${phase === 'on' ? 'primary' : 'secondary'}
    title=${label} aria-label=${label} disabled=${!online} onClick=${openPanel} />`;
}

export function RoomVoicePanel() {
  const state = useStore(s => s, Object.is, voiceState);
  const room = useStore(s => s.room);
  if (!state.open || !room) return null;
  return html`<${Modal} open=${true} title="队伍语音" onClose=${closePanel} width="6.8rem"
    actions=${html`<${Button} onClick=${closePanel}>关闭面板<//>`}>
    <div class="set-list">
      ${state.phase === 'off' ? html`<${Button} icon="mic" variant="primary" onClick=${joinVoice}>加入语音<//>`
        : state.phase === 'joining' ? html`<div class="set-row">正在加入语音…<${Button} onClick=${() => leaveVoice()}>取消<//></div>`
        : html`<div class="set-row"><${Button} onClick=${toggleVoiceMic}>${state.muted ? '打开麦克风' : '关闭麦克风'}<//>
            <${Button} variant="danger" onClick=${() => leaveVoice()}>退出语音<//></div>
          <label class="set-row"><span class="set-row__label">队友音量</span>
            <input type="range" min="0" max="100" value=${Math.round(state.volume * 100)}
              onInput=${e => setVoiceVolume(Number(e.currentTarget.value) / 100)} /></label>
          ${!state.peers.length && html`<p role="status">已加入，等待队友加入语音。</p>`}
          ${state.peers.map(p => html`<div class="set-row" key=${p.id}>
            <span>${room.seats.find(s => s?.playerId === p.id)?.name || '队友'}</span><span>${peerStatus[p.status]}</span></div>`)}
          ${state.peers.some(p => p.status === 'failed') && html`<p role="status">与部分队友连接失败。可以退出再加入语音，跨网连接请确认服务器已配置 TURN。</p>`}
          ${state.peers.some(p => p.blocked) && html`<${Button} onClick=${resumePlayback}>播放队友声音<//>`}`}
      ${state.error && html`<p role="alert">${state.error}</p>`}
    </div><//>`;
}
