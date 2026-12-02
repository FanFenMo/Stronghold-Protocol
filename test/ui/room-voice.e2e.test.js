import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../helpers/server.js';

// Four isolated profiles through the game UI, with a browser-generated microphone on each.
test('four players receive three live audio tracks each; leaving voice keeps the game socket online', {
  skip: process.env.SP_E2E !== '1' || !process.env.CHROME_PATH,
  timeout: 120000,
}, async () => {
  const { default: puppeteer } = await import('puppeteer-core');
  const server = await startServer({ port: 0, host: '127.0.0.1', quiet: true });
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: [
      '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling',
    ] });
    const pages = [];
    let code;
    for (let i = 0; i < 4; i++) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.goto('http://127.0.0.1:' + server.port);
      await page.waitForSelector('.title-login input');
      await page.type('.title-login input', 'Voice' + i);
      await page.click('.title-login button');
      await page.waitForSelector('.lobby-screen');
      code = await page.evaluate(async code => {
        const { net } = await import('/js/net.js');
        const { store } = await import('/js/store.js');
        if (code) await net.request('room.join', { code });
        else await net.request('room.create', { mode: 'coop', difficulty: 'NORMAL' });
        return store.get().room.code;
      }, code);
      await page.click('button[aria-label="队伍语音"]');
      await page.locator('::-p-text(加入语音)').click();
      await page.waitForSelector('button[aria-label="队伍语音（已加入）"]');
      pages.push(page);
    }
    const receiving = (n) => [...document.querySelectorAll('audio')].filter(a =>
      a.srcObject?.getAudioTracks().some(t => t.readyState === 'live' && !t.muted) && a.currentTime > 0).length === n;
    await Promise.all(pages.map(p => p.waitForFunction(receiving, { timeout: 40000 }, 3)));
    const first = pages[0];
    await first.locator('::-p-text(关闭麦克风)').click();
    await first.locator('::-p-text(打开麦克风)').wait();
    await first.locator('::-p-text(退出语音)').click();
    await Promise.all(pages.slice(1).map(p => p.waitForFunction(receiving, {}, 2)));
    assert.equal(await first.evaluate(async () => {
      const { net } = await import('/js/net.js');
      await net.request('room.ready', { ready: true });
      return net.status;
    }), 'online');
  } finally {
    await browser?.close();
    await server.close();
  }
});
