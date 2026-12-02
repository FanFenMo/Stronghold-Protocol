import { createHmac } from 'node:crypto';
import { ERR } from '../shared/constants.js';
import { sendSession, TokenBucket } from './net.js';

function iceServers(playerId, now) {
  const urls = (value) => (value || '').split(',').map(s => s.trim()).filter(Boolean);
  const stun = urls(process.env.SP_VOICE_STUN_URLS);
  const turn = urls(process.env.SP_VOICE_TURN_URLS);
  const servers = stun.length ? [{ urls: stun }] : [];
  const secret = process.env.SP_VOICE_TURN_SECRET;
  if (turn.length && secret) {
    const username = Math.floor(now / 1000 + 12 * 3600) + ':' + playerId;
    const credential = createHmac('sha1', secret).update(username).digest('base64');
    servers.push({ urls: turn, username, credential });
  }
  return servers;
}

// Membership is scoped to the current socket and a single join. Old SDP cannot attach to a new call.
export class RoomVoice {
  constructor() {
    this.members = new Map();
  }

  leave(id) {
    const member = this.members.get(id);
    if (!member) return;
    this.members.delete(id);
    for (const { session } of this.members.values()) {
      sendSession(session, { t: 'voice.left', id, key: member.key });
    }
  }

  handle(room, session, msg, now) {
    const id = session.playerId;
    const seat = room.seatOf(id);
    if (room.code !== msg.code || room.mode !== 'coop' || !seat?.connected || seat.left || seat.isBot) {
      return { error: ERR.BAD_TARGET };
    }
    const member = this.members.get(id);
    if (msg.t === 'voice.leave') {
      if (member?.key === msg.key) this.leave(id);
      return { ok: true };
    }
    // Cap large descriptions separately from gameplay. A fresh four-person mesh needs at most three per player.
    session.voiceBudget ??= new TokenBucket(1, 10, now);
    if (!session.voiceBudget.take(now)) return { error: ERR.RATE };
    if (msg.t === 'voice.join') {
      if (member && member.key !== msg.key) this.leave(id);
      const peers = [];
      for (const [peerId, peer] of this.members) {
        if (peerId === id) continue;
        peers.push({ id: peerId, key: peer.key });
        if (member?.key !== msg.key) sendSession(peer.session, { t: 'voice.member', id, key: msg.key });
      }
      this.members.set(id, { session, key: msg.key });
      sendSession(session, { t: 'voice.ready', key: msg.key, peers, iceServers: iceServers(id, now) });
      return { ok: true };
    }
    const peer = this.members.get(msg.to);
    if (!member || member.key !== msg.key || !peer || peer.key !== msg.peerKey || id === msg.to) {
      return { error: ERR.BAD_TARGET };
    }
    sendSession(peer.session, { t: 'voice.signal', from: id, key: peer.key, peerKey: member.key,
      type: msg.type, sdp: msg.sdp });
    return { ok: true };
  }
}
