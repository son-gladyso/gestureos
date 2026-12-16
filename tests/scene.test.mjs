import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';

function scene(start = async () => {}, send = async () => {}) {
  const browser = new EventTarget();
  const document = new EventTarget();
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const canvas = { style: {}, getContext: () => ctx };
  const video = {};
  const status = {};
  const fps = {};
  const gesture = { style: {}, setAttribute() {} };
  const elements = { camera: video, fx: canvas, status, fps, gesture };
  Object.assign(document, {
    createElement: () => canvas,
    getElementById: (id) => elements[id],
    querySelector: () => null,
    querySelectorAll: () => [],
  });
  Object.assign(browser, { isSecureContext: true, matchMedia: () => ({ matches: false }) });
  let result;
  let closed = 0;
  let cancelled = 0;
  let now = 0;
  let onFrame;
  let tick;
  const context = vm.createContext({
    window: browser,
    document,
    setTimeout() {},
    location: { hostname: 'localhost' },
    performance: { now: () => now },
    requestAnimationFrame(callback) {
      tick = callback;
      return 0;
    },
    cancelAnimationFrame() {
      cancelled++;
    },
    Hands: class {
      setOptions() {}
      onResults(fn) {
        result = fn;
      }
      send() {
        return send(result);
      }
      close() {
        closed++;
      }
    },
    Camera: class {
      constructor(_video, options) {
        onFrame = options.onFrame;
      }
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
    cancelled: () => cancelled,
    error: () => browser.dispatchEvent(new Event('error')),
    infer() {
      now += 100;
      return onFrame();
    },
    hide: () => browser.dispatchEvent(new Event('pagehide')),
    fps,
    render(elapsed) {
      now += elapsed;
      tick(now);
    },
    visible(value, elapsed = 0) {
      now += elapsed;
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

test('resuming a tab measures FPS from visible frames only', async () => {
  const app = scene();
  await flush();
  for (let i = 0; i < 35; i++) app.render(20);
  assert.equal(app.fps.textContent, '50 FPS');

  app.visible(false);
  app.visible(true, 10000);
  app.render(20);
  assert.equal(app.fps.textContent, '50 FPS');
  assert.match(app.status.textContent, /Scanning/);

  for (let i = 1; i < 25; i++) app.render(20);
  assert.equal(app.fps.textContent, '50 FPS');
  for (let i = 0; i < 10; i++) app.render(50);
  assert.equal(app.fps.textContent, '20 FPS');
  assert.match(app.status.textContent, /Low-latency/);
});

test('an inference started before hiding cannot count toward a hold after resuming', async () => {
  let finish;
  const app = scene(
    undefined,
    (result) =>
      new Promise((resolve) => {
        finish = () => {
          result(frame);
          resolve();
        };
      })
  );
  await flush();
  const oldFrame = app.infer();
  app.visible(false);
  app.visible(true);
  finish();
  await oldFrame;
  for (let i = 0; i < 3; i++) {
    const fresh = app.infer();
    finish();
    await fresh;
    assert.equal(app.gesture.textContent, i < 2 ? 'IDLE' : 'PINCH');
  }
});

test('a failed inference breaks a partial hold and clears an active pose', async () => {
  let fail = false;
  const app = scene(undefined, async (result) => {
    if (fail) throw new Error('synthetic frame failure');
    result(frame);
  });
  await flush();
  await app.infer();
  await app.infer();
  fail = true;
  await app.infer();
  fail = false;
  await app.infer();
  assert.equal(app.gesture.textContent, 'IDLE');
  await app.infer();
  await app.infer();
  assert.equal(app.gesture.textContent, 'PINCH');
  fail = true;
  await app.infer();
  assert.equal(app.gesture.textContent, 'IDLE');
  assert.match(app.status.textContent, /Scanning/);
});

test('an inference rejected after disposal cannot overwrite the last status', async () => {
  let reject;
  const app = scene(
    undefined,
    () =>
      new Promise((_, fail) => {
        reject = fail;
      })
  );
  await flush();
  for (let i = 0; i < 10; i++) {
    const inference = app.infer();
    if (i === 9) app.hide();
    reject(new Error('synthetic rejection'));
    await inference;
  }
  assert.doesNotMatch(app.status.textContent, /retrying/);
  assert.equal(app.closed(), 1);
});

test('an externally ended video track releases the scene and clears its pose', async () => {
  const track = new EventTarget();
  const app = scene(async (video) => {
    video.srcObject = { getTracks: () => [track], getVideoTracks: () => [track] };
  });
  await flush();
  for (let i = 0; i < 3; i++) app.result(frame);
  assert.equal(app.gesture.textContent, 'PINCH');
  track.readyState = 'ended';
  track.dispatchEvent(new Event('ended'));
  assert.equal(app.closed(), 1);
  app.result(frame);
  app.hide();
  assert.equal(app.gesture.textContent, 'IDLE');
  assert.equal(app.status.textContent, 'ERROR');
  assert.equal(app.video.srcObject, null);
  assert.equal(app.closed(), 1);
});

test('fatal errors release all resources even when one track refuses to stop', async () => {
  let stopped = 0;
  const track = new EventTarget();
  track.stop = () => {
    throw new Error('synthetic stop failure');
  };
  const app = scene(async (video) => {
    video.srcObject = {
      getTracks: () => [
        track,
        {
          stop() {
            stopped++;
          },
        },
      ],
      getVideoTracks: () => [track],
    };
  });
  await flush();
  assert.equal(getEventListeners(track, 'ended').length, 1);
  app.error();
  assert.equal(getEventListeners(track, 'ended').length, 0);
  app.visible(false);
  assert.equal(app.status.textContent, 'ERROR');
  assert.equal(app.cancelled(), 1);
  assert.equal(stopped, 1);
  assert.equal(app.video.srcObject, null);
  assert.equal(app.closed(), 1);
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
