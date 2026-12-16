import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

function scene(start = async () => {}) {
  const browser = new EventTarget();
  const document = new EventTarget();
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const canvas = { style: {}, getContext: () => ctx };
  const video = {};
  const status = {};
  const gesture = { style: {}, setAttribute() {} };
  const elements = { camera: video, fx: canvas, status, gesture };
  Object.assign(document, {
    createElement: () => canvas,
    getElementById: (id) => elements[id],
    querySelector: () => null,
    querySelectorAll: () => [],
  });
  Object.assign(browser, { isSecureContext: true, matchMedia: () => ({ matches: false }) });
  let result;
  let closed = 0;
  const context = vm.createContext({
    window: browser,
    document,
    setTimeout() {},
    location: { hostname: 'localhost' },
    performance,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    Hands: class {
      setOptions() {}
      onResults(fn) {
        result = fn;
      }
      close() {
        closed++;
      }
    },
    Camera: class {
      start() {
        return start(video);
      }
      stop() {}
    },
  });
  for (const name of [
    'gesture-config',
    'gesture-detector',
    'gesture-helpers',
    'gesture-policies',
    'script',
  ]) {
    vm.runInContext(readFileSync(name + '.js', 'utf8'), context, { filename: name });
  }
  return {
    gesture,
    status,
    video,
    result,
    closed: () => closed,
    hide: () => browser.dispatchEvent(new Event('pagehide')),
    visible(value) {
      document.hidden = !value;
      document.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

const frame = { multiHandLandmarks: [Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }))] };
const flush = () => new Promise((resolve) => setImmediate(resolve));

test('loss of tracking clears both the current pose and a partially held gesture', async () => {
  const app = scene();
  await flush();
  for (const missing of [{ multiHandLandmarks: [] }, { multiHandLandmarks: [[]] }, null]) {
    app.result(frame);
    app.result(frame);
    app.result(missing);
    app.result(frame);
    assert.equal(app.gesture.textContent, 'IDLE');
    app.result(frame);
    app.result(frame);
    assert.equal(app.gesture.textContent, 'PINCH');
    app.result(missing);
    assert.equal(app.gesture.textContent, 'IDLE');
  }
});

test('hidden tabs discard in-flight results and require a fresh hold', async () => {
  const app = scene();
  await flush();
  app.result(frame);
  app.result(frame);
  app.visible(false);
  app.result(frame);
  assert.match(app.status.textContent, /Paused/);
  app.visible(true);
  app.result(frame);
  assert.equal(app.gesture.textContent, 'IDLE');
});

test('a late camera grant cannot retain a stream or revive a disposed scene', async () => {
  let grant;
  let stops = 0;
  const app = scene(
    (video) =>
      new Promise((resolve) => {
        grant = () => {
          video.srcObject = {
            getTracks: () => [
              {
                stop() {
                  stops++;
                },
              },
            ],
          };
          resolve();
        };
      })
  );
  app.hide();
  const status = app.status.textContent;
  grant();
  await flush();
  app.result(frame);
  assert.equal(stops, 1);
  assert.equal(app.video.srcObject, null);
  assert.equal(app.closed(), 1);
  assert.equal(app.status.textContent, status);
});

test('a rejected startup releases the model and any partially opened stream', async () => {
  let stopped = false;
  const app = scene(async (video) => {
    video.srcObject = {
      getTracks: () => [
        {
          stop() {
            stopped = true;
          },
        },
      ],
    };
    throw new Error('playback refused');
  });
  await flush();
  assert.equal(stopped, true);
  assert.equal(app.closed(), 1);
  assert.equal(app.status.textContent, 'ERROR');
});
