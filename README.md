# GestureOS

[简体中文](docs/i18n/README.zh-CN.md) · [English](README.md) · [日本語](docs/i18n/README.ja.md) · [한국어](docs/i18n/README.ko.md) · [Español](docs/i18n/README.es.md) · [Français](docs/i18n/README.fr.md) · [Deutsch](docs/i18n/README.de.md) · [Português (Brasil)](docs/i18n/README.pt-BR.md) · [Русский](docs/i18n/README.ru.md) · [繁體中文](docs/i18n/README.zh-TW.md)

> Pinch your fingers and a purple vortex bursts from your fingertips. Open your hand and a pink hexagonal shield blooms around it, leaving a trail as you move. Close a fist and cyan particles rush into your palm.
>
> **GestureOS turns your webcam into a particle wand.** Under the hood the gesture rules are small and readable, so when it misreads your hand you can see *why*.

A small experimental browser playground for creative coders and anyone curious about camera interaction. It uses MediaPipe hand tracking and canvas particle VFX, and keeps the classifier separate from rendering.

**Camera frames never leave your browser.** MediaPipe loads from a CDN, so the first launch needs a network connection.

[Run it](#run-locally) · [What to try](#what-to-try) · [Troubleshooting](#troubleshooting) · [Contribute](#help-improve-gestureos) · [For AI agents](#-for-ai-agents)

---

## 👋 For humans

### Run locally

Needs Node.js 20+ (verified locally on Node 24), a modern browser with a camera, and `localhost` or HTTPS (camera APIs require a secure context).

```bash
npm install
npx http-server . -p 8080     # may download http-server on first use
```

Open <http://localhost:8080> and allow the camera. Opening `index.html` directly won't work.

**First win:** switch between open hand, fist and pinch and watch the scene respond. If the page loads but nothing tracks, see [Troubleshooting](#troubleshooting). A loaded page isn't a camera test.

### What to try

| Do this | Watch for | What you learn |
| --- | --- | --- |
| Open hand → fist | Gesture state and particle response change | How a physical action maps to a visible response |
| Touch thumb to index finger | Pinch burst | A small, explicit gesture instead of an opaque command list |
| Hover right at the edge of a pose | State flickers as landmark distances vary | Why distance and thresholds matter |
| Edit a rule in `gesture-detector.js` | A focused test plus the live scene | You can change behavior without touching the render loop |

The classifier uses **landmark-distance thresholds, not a trained model.** That makes it inspectable, but it says nothing about accuracy across people, cameras or distances. Lighting and camera placement matter a lot.

### What it isn't

Not an operating system, and it doesn't control your desktop or other apps. Everything stays inside this browser page. No real-camera recording is included yet.

### Troubleshooting

- **Camera won't start:** check browser permissions and close other apps using the camera.
- **Remote host:** use HTTPS.
- **Nothing loads:** check access to `cdn.jsdelivr.net` (MediaPipe) and the web-font host.
- **Gesture changes when you lean in:** expected. Normalized distances and fixed thresholds meet real-world framing. Adjust lighting and distance before blaming the classifier.

### Help improve GestureOS

Good first contributions: a misclassified boundary case, a clearer camera-failure message, keyboard accessibility, better setup steps.

| Contribution | Start here | Include |
| --- | --- | --- |
| Misclassified boundary | `gesture-detector.js`, `tests/run-tests.mjs` | Synthetic landmarks + expected state + why the rule should change |
| Clearer camera failure | `gesture-policies.js`, `script.js` | Failure condition, expected message, policy regression test |
| Easier instructions | `index.html`, `README.md` | Reproducible step; real device checks vs. static review |

Run `npm run check`, say which browser and camera checks you actually did, and open a PR. For bigger changes, open an [issue](https://github.com/son-gladyso/gestureos/issues) first. Report bugs with browser/OS, pose, lighting, expected vs. observed state. No camera video needed, and never attach someone else's recording without permission.

---

## 🤖 For AI agents

**Module map:**

| File | Role |
| --- | --- |
| `index.html` / `styles.css` | Shell, layout, visual system |
| `script.js` | Runtime loop, particles, camera lifecycle, mode changes (`onModeChange`) |
| `gesture-config.js` | Immutable constants: thresholds (`pinch`, `open`, `fist`, `MODE_HOLD_THRESHOLD`), colors |
| `gesture-helpers.js` | Shared utilities |
| `gesture-detector.js` | **Pure** gesture classification |
| `gesture-policies.js` | Quality mode, camera-context checks, error-message mapping |
| `tests/run-tests.mjs` | Unit checks for config/helpers/detector/policies |
| `scripts/quality-check.mjs` | Strict UTF-8 and structural integrity checks |

**Rules:**

- Keep `gesture-detector.js` and `gesture-policies.js` pure and independently testable; don't pull DOM, camera or rendering into them.
- Every classifier/policy change gets a synthetic-landmark test in `tests/run-tests.mjs`.
- Camera changes must cover permission denied, no camera and retry.
- Never add code that uploads frames or landmarks. Camera data stays client-side.
- Don't claim accuracy or cross-device validity from threshold tests, and don't claim device checks you didn't run.
- Keep local binaries, editor state, logs, `node_modules` and scratch pages out of the repo.

**Verify:**

```bash
npm run check     # lint + format:check + test (unit tests + integrity checks)
```
