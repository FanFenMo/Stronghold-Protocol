import { net } from './net.js';
import { createStore, store } from './store.js';

export function voiceRoom(state) {
  const room = state.room;
  return room?.mode === 'coop' && room.seats?.some(s =>
    s?.playerId === state.me.playerId && s.connected && !s.left && !s.isBot) ? room.code : null;
}

export const voiceState = createStore({
  phase: 'off', muted: false, volume: 0.8, peers: [], error: '', open: false,
});
let call = null;

function publishPeers() {
  voiceState.set({ peers: call ? [...call.peers.values()].map(p =>
    ({ id: p.id, status: p.status, blocked: p.blocked })) : [] });
}

function closePeer(peer) {
  clearTimeout(peer.deadline);
  peer.abort.abort();
  if (peer.pc) {
    peer.pc.onconnectionstatechange = peer.pc.ontrack = null;
    peer.pc.close();
  }
  if (peer.audio) {
    peer.audio.pause();
    peer.audio.srcObject = null;
    peer.audio.remove();
  }
}

export function leaveVoice(error = '') {
  const old = call;
  call = null;
  if (old) {
    if (old.requested && net.status === 'online' && voiceRoom(store.get()) === old.code) {
      // A room removal can reach the server before the final voice leave on this socket.
      void net.request('voice.leave', { code: old.code, key: old.key }).catch(() => {});
    }
    for (const peer of old.peers.values()) closePeer(peer);
    for (const track of old.stream?.getTracks() || []) track.stop();
  }
  voiceState.set({ phase: 'off', muted: false, peers: [], error });
}

export async function joinVoice() {
  if (call) return;
  const code = voiceRoom(store.get());
  if (!code || net.status !== 'online') return;
  if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia || !globalThis.RTCPeerConnection) {
    voiceState.set({ error: '请使用支持语音的浏览器，通过 HTTPS 或本机 localhost 打开游戏。' });
    return;
  }
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const current = { code, key, peers: new Map(), stream: null, requested: false };
  call = current;
  voiceState.set({ phase: 'joining', error: '' });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: { ideal: 1 }, echoCancellation: true }, video: false,
    });
    if (current !== call) { stream.getTracks().forEach(t => t.stop()); return; }
    current.stream = stream;
    stream.getAudioTracks()[0].onended = () => { if (call === current) leaveVoice('麦克风已断开，可以重新加入语音。'); };
    current.requested = true;
    await net.request('voice.join', { code, key: current.key });
  } catch (err) {
    if (call !== current) return;
    const message = err.name === 'NotAllowedError' ? '麦克风权限未开启，请在浏览器中允许后重试。'
      : err.name === 'NotFoundError' ? '没有找到可用的麦克风。' : '加入语音失败，请检查麦克风和网络后重试。';
    leaveVoice(message);
  }
}

function addPeer(current, id, key) {
  const old = current.peers.get(id);
  if (old?.key === key) return old;
  if (old) closePeer(old);
  const peer = { id, key, status: 'connecting', pc: null, audio: null, blocked: false, abort: new AbortController() };
  current.peers.set(id, peer);
  peer.deadline = setTimeout(() => failPeer(current, peer), 35000);
  publishPeers();
  return peer;
}

function live(current, peer) {
  return call === current && current.peers.get(peer.id) === peer && !peer.abort.signal.aborted;
}

function failPeer(current, peer) {
  if (!live(current, peer)) return;
  closePeer(peer);
  peer.status = 'failed';
  peer.blocked = false;
  publishPeers();
}

async function playPeer(current, peer) {
  try {
    await peer.audio.play();
    peer.blocked = false;
  } catch {
    peer.blocked = true;
  }
  if (live(current, peer)) publishPeers();
}

export function resumePlayback() {
  if (call) for (const peer of call.peers.values()) if (peer.blocked && peer.audio) void playPeer(call, peer);
}

export function setVoiceVolume(volume) {
  voiceState.set({ volume });
  if (call) for (const peer of call.peers.values()) if (peer.audio) peer.audio.volume = volume;
}

export function toggleVoiceMic() {
  if (!call?.stream) return;
  const muted = !voiceState.get().muted;
  for (const track of call.stream.getAudioTracks()) track.enabled = !muted;
  voiceState.set({ muted });
}

function connectPeer(current, peer) {
  const pc = new RTCPeerConnection({ iceServers: current.iceServers });
  peer.pc = pc;
  pc.ontrack = ({ track }) => {
    if (track.kind !== 'audio' || !live(current, peer)) return;
    const audio = peer.audio ||= document.body.appendChild(document.createElement('audio'));
    audio.volume = voiceState.get().volume;
    audio.srcObject = new MediaStream([track]);
    void playPeer(current, peer);
  };
  pc.onconnectionstatechange = () => {
    if (!live(current, peer)) return;
    if (pc.connectionState === 'failed') { failPeer(current, peer); return; }
    if (pc.connectionState === 'connected') {
      clearTimeout(peer.deadline);
      peer.status = 'connected';
    } else if (pc.connectionState === 'disconnected') {
      clearTimeout(peer.deadline);
      peer.deadline = setTimeout(() => failPeer(current, peer), 12000);
      peer.status = 'connecting';
    }
    publishPeers();
  };
  // addTrack creates a transceiver that the incoming offer can reuse for its audio m-line.
  const sender = pc.addTrack(current.stream.getAudioTracks()[0], current.stream);
  const transceiver = pc.getTransceivers().find(t => t.sender === sender);
  const codecs = globalThis.RTCRtpSender?.getCapabilities?.('audio')?.codecs || [];
  const opus = codecs.filter(codec => codec.mimeType.toLowerCase() === 'audio/opus');
  if (opus.length) transceiver.setCodecPreferences?.(opus);
  return pc;
}

// Batch the ICE candidates into the local description. No candidate polling or per-candidate game messages.
function gather(pc, signal) {
  if (pc.iceGatheringState === 'complete' || signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', changed);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const changed = () => { if (pc.iceGatheringState === 'complete') done(); };
    const timer = setTimeout(done, 10000);
    pc.addEventListener('icegatheringstatechange', changed);
    signal.addEventListener('abort', done, { once: true });
  });
}

async function limitSpeechBitrate(pc) {
  const sender = pc.getSenders().find(s => s.track?.kind === 'audio');
  const params = sender.getParameters();
  if (!params.encodings?.length) return;
  params.encodings[0].maxBitrate = 20000;
  // Keep native congestion control if the browser cannot apply an audio bitrate limit.
  await sender.setParameters(params).catch(() => {});
}

async function negotiate(current, peer, incoming) {
  try {
    if (!live(current, peer)) return;
    if (incoming?.type === 'answer') {
      if (peer.pc?.signalingState === 'have-local-offer') {
        await peer.pc.setRemoteDescription(incoming);
        if (live(current, peer)) await limitSpeechBitrate(peer.pc);
      }
      return;
    }
    if (peer.pc) return;
    const pc = connectPeer(current, peer);
    if (incoming) await pc.setRemoteDescription(incoming);
    await pc.setLocalDescription(incoming ? await pc.createAnswer() : await pc.createOffer());
    if (incoming && live(current, peer)) await limitSpeechBitrate(pc);
    await gather(pc, peer.abort.signal);
    if (!live(current, peer)) return;
    const { type, sdp } = pc.localDescription;
    await net.request('voice.signal', { code: current.code, to: peer.id, peerKey: peer.key, key: current.key, type, sdp });
  } catch {
    failPeer(current, peer);
  }
}

export function installRoomVoice() {
  net.on('voice.ready', msg => {
    const current = call;
    if (!current || current.key !== msg.key || current.iceServers) return;
    current.iceServers = msg.iceServers;
    voiceState.set({ phase: 'on' });
    // Only the newcomer offers. Existing members answer, including simultaneous joins ordered by the server.
    for (const { id, key } of msg.peers) void negotiate(current, addPeer(current, id, key));
  });
  net.on('voice.member', msg => { if (call?.iceServers) addPeer(call, msg.id, msg.key); });
  net.on('voice.left', msg => {
    const peer = call?.peers.get(msg.id);
    if (!peer || peer.key !== msg.key) return;
    closePeer(peer);
    call.peers.delete(msg.id);
    publishPeers();
  });
  net.on('voice.signal', msg => {
    const peer = call?.peers.get(msg.from);
    if (call?.key === msg.key && peer?.key === msg.peerKey) {
      void negotiate(call, peer, { type: msg.type, sdp: msg.sdp });
    }
  });
  net.on('status', ({ status }) => {
    if (call && status !== 'online') leaveVoice('网络连接已断开，恢复后可重新加入语音。');
  });
  store.subscribe((state, prev) => {
    if (prev.room === state.room && prev.me === state.me) return;
    if (voiceRoom(state) !== voiceRoom(prev)) {
      leaveVoice();
      voiceState.set({ open: false });
    }
  });
  window.addEventListener('pagehide', () => leaveVoice());
}
