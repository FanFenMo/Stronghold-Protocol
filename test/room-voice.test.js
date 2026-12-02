import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers/server.js';
import { connectAs } from './helpers/wsClient.js';

test('room voice isolates seats, directs SDP, and discards stale joins on kick or disconnect', async () => {
  const server = await startServer({ port: 0, host: '127.0.0.1', quiet: true });
  const clients = [];
  async function player(name) {
    const { client, welcome } = await connectAs('ws://127.0.0.1:' + server.port + '/ws', name);
    clients.push(client);
    return { client, id: welcome.playerId };
  }
  async function ok(user, msg) {
    const reply = await user.client.request(msg);
    assert.equal(reply.t, 'ok', JSON.stringify(reply));
  }
  try {
    const host = await player('Host');
    await ok(host, { t: 'room.create', mode: 'coop', difficulty: 'NORMAL' });
    const { code } = await host.client.waitFor('room.state');
    const join = (key) => ({ t: 'voice.join', code, key });
    await ok(host, join('h'));
    const peers = [];
    for (const key of ['a', 'b', 'c']) {
      const peer = await player(key);
      await ok(peer, { t: 'room.join', code });
      await ok(peer, join(key));
      const ready = await peer.client.waitFor('voice.ready');
      assert.deepEqual(ready.peers.map(p => p.key), ['h', ...peers.map(p => p.key)]);
      peers.push({ ...peer, key });
    }
    const watcher = await player('Watcher');
    await ok(watcher, { t: 'room.spectate', code });
    assert.equal((await watcher.client.request(join('w'))).t, 'error');
    const visitor = await player('Visitor');
    await ok(visitor, { t: 'room.create', mode: 'coop', difficulty: 'NORMAL' });
    assert.equal((await visitor.client.request(join('v'))).t, 'error');

    const [guest, other] = peers;
    const signal = { t: 'voice.signal', code, key: 'h', to: guest.id, peerKey: 'a', type: 'offer', sdp: 'v=0\r\n' };
    await ok(host, signal);
    const offer = await guest.client.waitFor('voice.signal');
    assert.deepEqual([offer.from, offer.key, offer.peerKey], [host.id, 'a', 'h']);
    await Promise.all([watcher, visitor, other].map(p => p.client.expectNone('voice.signal')));

    await ok(guest, { t: 'voice.leave', code, key: 'a' });
    await ok(guest, join('new'));
    assert.equal((await host.client.request(signal)).t, 'error');
    await ok(host, { ...signal, peerKey: 'new' });
    await ok(host, { t: 'room.kick', seat: 1, playerId: guest.id });
    await host.client.waitFor('voice.left', m => m.key === 'new');
    assert.equal((await guest.client.request(join('removed'))).t, 'error');
    await other.client.close();
    await host.client.waitFor('voice.left', m => m.id === other.id);
    await ok(host, { t: 'room.ready', ready: true });
  } finally {
    await Promise.all(clients.filter(c => c.isOpen).map(c => c.close()));
    await server.close();
  }
});
