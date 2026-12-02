'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const root = path.resolve(__dirname, '..');
const contentTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.png': 'image/png'
};

async function run() {
  const server = http.createServer(async (request, response) => {
    try {
      const file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
      if (!file.startsWith(root + path.sep)) {
        response.writeHead(403).end();
        return;
      }
      const content = await fs.readFile(file);
      response.writeHead(200, {'Content-Type': contentTypes[path.extname(file)] || 'application/octet-stream'});
      response.end(content);
    } catch (error) {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  let browser;
  let standaloneDirectory;
  let standaloneFile;
  try {
    browser = await chromium.launch({channel: process.env.COLORPICKER_BROWSER || 'msedge'});
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));

    standaloneDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'colorpicker-standalone-'));
    standaloneFile = path.join(standaloneDirectory, 'standalone.html');
    await fs.copyFile(path.join(root, 'standalone.html'), standaloneFile);
    const standaloneUrl = pathToFileURL(standaloneFile).href;
    const standaloneRequests = [];
    const recordRequest = request => standaloneRequests.push(request.url());
    page.on('request', recordRequest);
    await page.context().setOffline(true);
    await page.goto(standaloneUrl);
    assert.deepEqual(errors, []);
    assert.equal(await page.evaluate(() => typeof window.jQuery), 'undefined');
    await page.addStyleTag({content: 'body { position: relative; margin: 80px; }'});
    const host = page.locator('#popup');
    await host.click();
    const popup = page.locator('.ui-colorpicker-dialog');
    await popup.waitFor();
    assert.equal(await popup.locator('.ui-colorpicker-special-transparent').count(), 0);
    const opacity = popup.getByRole('spinbutton', {name: 'Opacity'});
    assert.equal(await opacity.inputValue(), '100');
    await opacity.fill('0');
    assert.equal(await page.locator('#selected').textContent(), '#4078c000');
    await opacity.fill('100');
    assert.equal(await page.locator('#selected').textContent(), '#4078c0ff');
    assert.equal(await popup.evaluate(element => getComputedStyle(element).position), 'absolute');
    const anchor = await host.boundingBox();
    const before = await popup.boundingBox();
    assert.ok(Math.abs(before.x - anchor.x) < 1, 'Popup left aligns with the input');
    assert.ok(Math.abs(before.y - anchor.y - anchor.height) < 1, 'Popup opens below the input');
    const header = await popup.locator('.ui-dialog-title').boundingBox();
    await page.mouse.move(header.x + 5, header.y + 5);
    await page.mouse.down();
    await page.mouse.move(header.x + 40, header.y + 20);
    await page.mouse.up();
    const after = await popup.boundingBox();
    assert.ok(Math.abs(after.x - before.x - 35) < 1, 'Popup follows horizontal drag distance');
    assert.ok(Math.abs(after.y - before.y - 15) < 1, 'Popup follows vertical drag distance');
    const map = popup.locator('.ui-colorpicker-map');
    await map.click({position: {x: 40, y: 40}});
    assert.notEqual(await page.locator('#selected').textContent(), '#4078c0ff');
    await page.keyboard.press('Escape');
    await popup.waitFor({state: 'detached'});

    const inline = page.locator('#inline');
    assert.equal(await inline.locator('input[type=range]').count(), 3);
    await inline.locator('input[type=range]').first().focus();
    await page.keyboard.press('End');
    assert.match(await inline.locator('.ui-colorpicker-hex-input').inputValue(), /^#?ff/i);
    await inline.locator('select').selectOption('html');
    assert.ok(await inline.locator('.ui-colorpicker-swatch').count() > 0);
    await inline.locator('.ui-colorpicker-memory').click();
    assert.equal(await inline.locator('.ui-colorpicker-memory .ui-colorpicker-swatch').count(), 1);
    const lifecycle = await page.evaluate(() => {
      const input = document.createElement('input');
      input.value = '#ff0000';
      document.body.append(input);
      const events = [];
      for (const name of ['init', 'ready', 'select', 'stop']) {
        input.addEventListener('colorpicker:' + name, () => events.push(name));
      }
      const picker = new ColorPicker(input);
      picker.option({color: 'rgb(0, 0, 255)', disabled: true});
      const result = {events, color: picker.getColor('HEX'), disabled: input.disabled};
      picker.destroy();
      input.click();
      result.destroyed = !document.querySelector('.ui-colorpicker-dialog') && !input.disabled;
      return result;
    });
    assert.deepEqual(lifecycle, {
      events: ['init', 'ready', 'select', 'stop'], color: '0000ff', disabled: true, destroyed: true
    });
    assert.deepEqual(errors, []);
    console.log('Offline standalone example and native API passed in ' + browser.version());

    const themeSelect = page.getByLabel('Theme for both pickers');
    await host.click();
    await opacity.fill('50');
    const inlinePanel = inline.locator('.colorpicker-native');
    const inlineElement = await inlinePanel.elementHandle();
    const popupElement = await popup.elementHandle();
    const inlineBounds = await inlinePanel.boundingBox();
    const popupBounds = await popup.boundingBox();
    const inlineColor = await inline.locator('.ui-colorpicker-hex-input').inputValue();
    const popupColor = await page.locator('#selected').textContent();
    const backgrounds = new Set();
    const inputStyles = new Set();
    const themeOptions = await themeSelect.locator('option').evaluateAll(options => options.map(option => option.value));
    assert.deepEqual(themeOptions, ['', 'phosphor', 'porcelain', 'carbon', 'matcha', 'ultraviolet', 'glass', 'mist']);

    for (const theme of [...themeOptions.slice(1), themeOptions[0]]) {
      await themeSelect.selectOption(theme);
      assert.equal(await inlineElement.evaluate(element => element.isConnected), true);
      assert.equal(await popupElement.evaluate(element => element.isConnected), true);
      assert.deepEqual(await inlinePanel.boundingBox(), inlineBounds);
      assert.deepEqual(await popup.boundingBox(), popupBounds);
      const popupBackground = await popup.evaluate(element => getComputedStyle(element).background);
      const inlineBackground = await inlinePanel.evaluate(element => getComputedStyle(element).background);
      assert.equal(popupBackground, inlineBackground);
      backgrounds.add(popupBackground);
      inputStyles.add(await opacity.evaluate(element => {
        const style = getComputedStyle(element);
        return [style.background, style.borderColor, style.borderRadius, style.boxShadow].join('|');
      }));
    }
    assert.equal(backgrounds.size, themeOptions.length);
    assert.equal(inputStyles.size, themeOptions.length);
    assert.equal(await opacity.inputValue(), '50');
    assert.equal(await page.locator('#selected').textContent(), popupColor);
    assert.equal(await inline.locator('.ui-colorpicker-hex-input').inputValue(), inlineColor);
    await page.keyboard.press('Escape');
    await popup.waitFor({state: 'detached'});
    assert.deepEqual(errors, []);
    assert.deepEqual(standaloneRequests.filter(url => !url.startsWith('data:')), [standaloneUrl]);
    console.log('All seven standalone themes passed in inline and popup modes');

    page.off('request', recordRequest);
    await page.context().setOffline(false);
    await page.goto(base + '/test/index.html');
    await page.waitForFunction(() => window.qunitResult);
    const result = await page.evaluate(() => ({
      ...window.qunitResult,
      failures: [...document.querySelectorAll('#qunit-tests > .fail')].map(node => node.innerText)
    }));
    assert.equal(result.failed, 0, result.failures.join('\n'));
    const legacy = await page.evaluate(async () => {
      const classicRegistry = jQuery.colorpicker;
      const {default: install} = await import('../jquery.colorpicker.mjs');
      const widget = install(jQuery);
      const input = jQuery('<input value="#123456">').appendTo('body');
      const events = [];
      input.on('colorpickerselect', (event, data) => events.push(data.formatted));
      input.colorpicker({duration: 0, parts: 'draggable', select: (event, data) => {
        events.push(data.colorPicker instanceof widget);
      }});
      const chainable = input.colorpicker('open') === input;
      const themed = !!document.querySelector('.colorpicker-themed.ui-widget');
      input.colorpicker('setColor', '#ff0000');
      const color = input.colorpicker('getColor', 'HEX');
      input.colorpicker('destroy');
      return {
        events, chainable, themed, color,
        sharedRegistry: jQuery.colorpicker === classicRegistry,
        destroyed: !input.colorpicker('instance')
      };
    });
    assert.deepEqual(legacy, {
      events: ['ff0000', true], chainable: true, themed: true, color: 'ff0000',
      sharedRegistry: true, destroyed: true
    });
    const wrapperOptions = await page.evaluate(async () => {
      const input = jQuery('<input value="#123456">').appendTo('body');
      const target = jQuery('<div>').css({position: 'absolute', top: 150, left: 100}).appendTo('body');
      input.colorpicker({
        showAnim: 'fade', duration: 25,
        position: {my: 'left top', at: 'left top', of: target, collision: 'none'}
      });
      input.colorpicker('open');
      const dialog = input.colorpicker('instance').picker.panel;
      await jQuery(dialog).promise();
      const position = dialog.getBoundingClientRect();
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('The jQuery UI fade effect did not finish')), 2000);
        input.one('colorpickerclose', () => {
          clearTimeout(timer);
          resolve();
        }).colorpicker('close');
      });
      input.colorpicker('destroy');
      return {x: position.x, y: position.y, detached: !dialog.isConnected};
    });
    assert.deepEqual(wrapperOptions, {x: 100, y: 150, detached: true});
    assert.deepEqual(errors, []);
    console.log('jQuery UI wrapper and ' + result.total + ' QUnit assertions passed');

    await page.route('https://code.jquery.com/**', async route => {
      const request = new URL(route.request().url()).pathname;
      const files = {
        '/jquery-3.7.1.min.js': 'jquery/dist/jquery.js',
        '/ui/1.14.1/jquery-ui.min.js': 'jquery-ui/dist/jquery-ui.js',
        '/ui/1.14.1/themes/ui-lightness/jquery-ui.css': 'jquery-ui/dist/themes/base/jquery-ui.css'
      };
      if (files[request]) await route.fulfill({path: path.join(root, 'node_modules', files[request])});
      else await route.abort();
    });
    await page.goto(base + '/demo.html', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => window.jQuery?.('.cp-basic').first().colorpicker('instance'));
    await page.locator('.cp-basic').first().click();
    await page.locator('.ui-colorpicker-dialog.colorpicker-themed').waitFor();
    assert.deepEqual(errors, []);
    console.log('Themed wrapper demo opened successfully');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    if (standaloneFile) await fs.rm(standaloneFile, {force: true});
    if (standaloneDirectory) await fs.rmdir(standaloneDirectory);
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
