import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const root = new URL(process.env.GUIDE_URL || 'http://127.0.0.1:8766/');
const liveHome = 'https://ricmurtapsicologia.github.io/Guia-de-Apoio-a-Saude-Mental/';
const pages = ['index.html', 'temas.html', 'praticas.html', 'checkin.html',
  'apoio.html', 'assistir.html', 'recursos.html', 'privacidade.html'];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--no-sandbox']
});
const linksChecked = new Set();

async function auditRoute(page, route, width) {
  const response = await page.goto(new URL(route, root).href);
  assert.equal(response.status(), 200, route);
  assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR');
  assert.equal(await page.locator('meta[name="guide-release"]').getAttribute('content'), '3.1.0');
  assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),
    liveHome + (route === 'index.html' ? '' : route));
  assert.equal(await page.locator('h1').count(), 1);
  assert.ok(await page.locator('header a[href="apoio.html"]').isVisible(), route);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Horizontal overflow on ' + route + ' at ' + width);

  if (route === 'temas.html') {
    const cards = await page.locator('.topic').evaluateAll(nodes =>
      nodes.map(node => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x, y, width, height };
      }));
    assert.equal(cards.length, 10);
    if (width < 720) {
      assert.ok(cards.every(card => card.x === cards[0].x && card.width === cards[0].width));
    } else {
      for (let start = 0; start < cards.length; start += 2) {
        const [left, right] = cards.slice(start, start + 2);
        assert.equal(left.y, right.y, 'Misaligned topic row');
        assert.ok(Math.abs(left.width - right.width) <= 1 && Math.abs(left.height - right.height) <= 1);
      }
    }
  }

  if (width === 320) {
    if (route === 'apoio.html') {
      assert.ok(await page.locator('main a[href="tel:192"]').evaluate(link =>
        link.getBoundingClientRect().bottom <= visualViewport.height), 'Urgent action below first viewport');
    }
    const textSize = await page.addStyleTag({ content: 'html {font-size:200% !important}' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
      'Horizontal overflow with enlarged text on ' + route);
    await textSize.evaluate(node => node.remove());

    const locals = await page.locator('a[href]').evaluateAll((anchors) => anchors.map((a) => a.href));
    for (const href of new Set(locals)) {
      if (!href.startsWith(root.href) || linksChecked.has(href)) continue;
      const target = new URL(href);
      const localResponse = await page.request.get(target.href);
      assert.equal(localResponse.status(), 200, href);
      if (target.hash) {
        const body = await localResponse.text();
        const exists = await page.evaluate(({ raw, id }) =>
          !!new DOMParser().parseFromString(raw, 'text/html').getElementById(id),
        { raw: body, id: target.hash.slice(1) });
        assert.ok(exists, href);
      }
      linksChecked.add(href);
    }
  }

  if (width === 320 || width === 1280) {
    if (route === 'temas.html') await page.locator('.topic summary').first().press('Enter');
    if (route === 'checkin.html') await page.locator('[data-state="mal"]').click();
    if (route === 'assistir.html') await page.getByText('Ouvir só o áudio').first().click();
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () => (await axe.run()).violations.map(
      ({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })
    ));
    assert.deepEqual(violations, [], route + ' at ' + width);
  }
}

try {
  for (const width of [320, 390, 540, 768, 1024, 1280, 1920]) {
    const mobile = width < 768;
    const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 844 }, isMobile: mobile,
      hasTouch: mobile, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    const external = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('request', (request) => {
      if (!request.url().startsWith(root.href) && !request.url().startsWith('data:')) {
        external.push(request.url());
      }
    });
    for (const route of pages) await auditRoute(page, route, width);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    await context.close();
    console.log('BROWSER_PASS', width, 'all routes');
  }

  const context = await browser.newContext({ viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: async ({ url }) => { window.shared = url; } });
  });
  const page = await context.newPage();
  await page.goto(root.href);
  assert.ok(await page.locator('.hero-media').evaluate((image) => image.complete && image.naturalWidth > 0));
  assert.ok(await page.locator('[data-guide-home]').evaluate(hero =>
    hero.querySelector('.hero-media').getBoundingClientRect().bottom <=
      hero.querySelector('h1').getBoundingClientRect().top &&
    hero.getBoundingClientRect().bottom <= document.querySelector('#comecar').getBoundingClientRect().top));
  assert.ok(await page.locator('meta[property="og:image"]').getAttribute('content'));
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Ir para o conteúdo');
  await page.keyboard.press('Enter');
  assert.equal(new URL(page.url()).hash, '#conteudo');
  await page.getByRole('link', { name: 'Escolher por onde começar' }).tap();
  await page.getByRole('link', { name: 'Entender o que sinto' }).tap();
  await page.waitForURL('**/temas.html');
  assert.equal(await page.locator('.topic').count(), 10);
  const photographs = await page.locator('.topic img').all();
  assert.equal(photographs.length, 10);
  const deliveredImages = new Set();
  for (const photo of photographs) {
    await photo.scrollIntoViewIfNeeded();
    const source = await photo.evaluate(async img => {
      await img.decode();
      return img.currentSrc;
    });
    assert.ok(source.includes('/midia/temas/'));
    deliveredImages.add(source);
  }
  assert.equal(deliveredImages.size, 10);
  await page.locator('.topic summary').nth(0).press('Enter');
  await page.locator('.topic summary').nth(1).press('Space');
  assert.equal(await page.locator('.topic[open]').count(), 1);

  await page.getByRole('navigation').getByRole('link', { name: 'Práticas' }).tap();
  await page.waitForURL('**/praticas.html');
  assert.equal(await page.locator('.trail').count(), 4);
  assert.equal(await page.locator('.passos li:visible').count(), 1);
  await page.getByRole('button', { name: 'Próximo passo' }).press('Enter');
  assert.equal(await page.locator('#passo-status').textContent(), 'Passo 2 de 4');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'LI');
  await page.getByRole('button', { name: 'Ver todos os passos' }).tap();
  assert.equal(await page.locator('.passos li:visible').count(), 4);

  await page.getByRole('navigation').getByRole('link', { name: 'Check-in' }).tap();
  await page.waitForURL('**/checkin.html');
  await page.waitForLoadState('networkidle');
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  for (const [state, destination] of Object.entries({
    ok: 'praticas.html#pratica', alerta: 'praticas.html#trilhas', mal: 'apoio.html'
  })) {
    await page.locator('[data-state="' + state + '"]').tap();
    assert.equal(await page.locator('[aria-pressed="true"]').count(), 1);
    assert.equal(await page.locator('#checkinResult a').getAttribute('href'), destination);
  }
  await page.getByRole('button', { name: 'Limpar resposta' }).tap();
  assert.equal(await page.locator('[aria-pressed="true"]').count(), 0);
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  assert.equal(await page.evaluate(() => document.cookie), '');
  assert.deepEqual(requests, []);

  const legacy = {
    'apoio-imediato': 'apoio.html', biblioteca: 'temas.html', trilhas: 'praticas.html#trilhas',
    pratica: 'praticas.html#pratica', checkin: 'checkin.html', videos: 'assistir.html',
    referencias: 'recursos.html#referencias', ferramentas: 'recursos.html#ferramentas',
    contato: 'recursos.html#contato'
  };
  for (const [fragment, target] of Object.entries(legacy)) {
    await page.goto(new URL('#' + fragment, root).href);
    await page.waitForURL(new URL(target, root).href);
  }
  await page.goto(root.href);
  await page.getByRole('button', { name: 'Compartilhar guia' }).tap();
  assert.equal(await page.evaluate(() => window.shared), liveHome);

  await page.goto(new URL('assistir.html', root).href);
  const mediaLoads = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter((resource) => /\.(mp4|mp3)$/.test(resource.name)).length);
  assert.equal(mediaLoads, 0);
  for (const clip of ['conheca', 'pratica']) {
    const section = page.locator('#video-' + clip);
    const video = section.locator('video');
    const audio = section.locator('audio');
    await video.evaluate((element) => { element.muted = true; return element.play(); });
    await page.waitForFunction((id) => document.querySelector('#video-' + id + ' video').currentTime > .3, clip);
    await page.waitForFunction((id) => document.querySelector('#video-' + id + ' video').textTracks[0].cues?.length === 4, clip);
    const duration = await video.evaluate((element) => { element.pause(); return element.duration; });
    assert.ok(duration > 15 && duration < 30);
    await section.getByText('Ouvir só o áudio').click();
    await audio.evaluate((element) => { element.muted = true; return element.play(); });
    await page.waitForFunction((id) => document.querySelector('#video-' + id + ' audio').currentTime > .25, clip);
    assert.ok(Math.abs(await audio.evaluate((element) => {
      element.pause();
      return element.duration;
    }) - duration) < .15);
    assert.equal(await section.locator('.detalhe p').count(), 4);
    await audio.evaluate(element => element.play());
    await section.getByText('Ouvir só o áudio').click();
    await page.waitForFunction(id => document.querySelector('#video-' + id + ' audio').paused, clip);
    await section.getByText('Ouvir só o áudio').click();
    await audio.evaluate(element => element.play());
    await video.evaluate(element => element.play());
    await page.waitForFunction(id => document.querySelector('#video-' + id + ' audio').paused, clip);
    assert.equal(await video.evaluate(element => element.paused), false);
    await video.evaluate(element => element.pause());
    console.log('MEDIA_PASS', clip, duration, 'captions and audio');
  }
  await context.close();

  const noScript = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
  const fallback = await noScript.newPage();
  await fallback.goto(new URL('#apoio-imediato', root).href);
  assert.ok(await fallback.locator('#apoio-imediato a[href="tel:192"]').isVisible());
  await fallback.locator('header a[href="apoio.html"]').click();
  assert.ok(await fallback.locator('a[href="tel:192"]').isVisible());
  assert.ok(await fallback.locator('a[href="tel:192"]').evaluate(link => link.getBoundingClientRect().bottom <= innerHeight));
  assert.ok(await fallback.locator('a[href="tel:188"]').isVisible());
  await fallback.goto(new URL('praticas.html', root).href);
  assert.equal(await fallback.locator('.passos li:visible').count(), 4);
  await noScript.close();
  console.log('FLOW_PASS check-in, practice, old links, sharing, urgent access, no JavaScript');
} finally {
  await browser.close();
}
