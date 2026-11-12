# GestureOS

[简体中文](README.zh-CN.md) · [English](../../README.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [繁體中文](README.zh-TW.md)

<!-- Documentation source: gestureos README rewrite 2026-11-12; locale: zh-CN -->

> 手指一捏，指尖炸开一团紫色漩涡；张开手掌，一面粉色六边形护盾在掌心绽开，移动时拖出尾迹；握紧拳头，青色粒子向手心汇聚。
>
> **GestureOS 把你的摄像头变成一根粒子魔杖。** 背后的手势规则又小又好读——它认错手势时，你能看明白**为什么**。

一个面向创意编程者和摄像头交互爱好者的浏览器小实验：MediaPipe 手部追踪 + Canvas 粒子特效，手势分类和渲染彻底分开。

**摄像头画面不会离开你的浏览器。** MediaPipe 通过 CDN 加载，所以首次启动需要联网。

---

## 👋 给人读的部分

### 本地运行

需要 Node.js 20+（本地验证用的是 Node 24）、带摄像头的现代浏览器，以及 `localhost` 或 HTTPS（摄像头 API 要求安全上下文）。

```bash
npm install
npx http-server . -p 8080     # 首次可能会下载 http-server
```

打开 <http://localhost:8080>，允许使用摄像头。直接双击 `index.html` 不行。

**第一次成功**：在张手、握拳、捏合之间切换，看场景跟着变。页面打开了但没追踪到，请看下面的故障排查——能打开页面不等于摄像头验收。

### 可以试试

| 这样做 | 注意看 | 你会明白 |
| --- | --- | --- |
| 张手 → 握拳 | 手势状态和粒子反应切换 | 身体动作如何对应到可见反馈 |
| 拇指碰食指 | 捏合爆发 | 小而明确的手势，而不是一堆看不懂的指令 |
| 停在某个手势的边界附近 | 关键点距离变化时状态来回跳 | 为什么距离和阈值很重要 |
| 改 `gesture-detector.js` 里一条规则 | 对应测试 + 实时场景 | 不碰渲染循环也能改交互 |

分类器用的是**关键点距离阈值，不是训练出来的模型**。好处是看得懂，代价是它不能说明对不同人、不同摄像头、不同距离的准确率。光线和摄像头位置影响很大。

### 它不是什么

不是操作系统，也不能控制你的桌面或其他应用——一切只发生在这个网页里。目前还没附真实摄像头录屏。

### 故障排查

- **摄像头起不来**：检查浏览器权限，关掉其他占用摄像头的程序。
- **远程主机**：用 HTTPS。
- **什么都没加载**：检查能否访问 `cdn.jsdelivr.net`（MediaPipe）和网页字体服务。
- **靠近一点手势就变了**：正常——归一化距离 + 固定阈值遇上真实取景。先调光线和距离，再怀疑分类器。

### 参与改进

适合入手：误判的边界手势、更清楚的摄像头错误提示、键盘可访问性、更好跟的安装步骤。

| 贡献 | 从哪开始 | PR 里要有 |
| --- | --- | --- |
| 误判的边界手势 | `gesture-detector.js`、`tests/run-tests.mjs` | 合成关键点 + 期望状态 + 为什么规则该改 |
| 摄像头失败提示 | `gesture-policies.js`、`script.js` | 失败条件、期望提示、策略回归测试 |
| 说明更易懂 | `index.html`、`README.md` | 可复现步骤；区分真机检查和静态审阅 |

跑 `npm run check`，写清实际做了哪些浏览器 / 摄像头检查，再开 PR。大改动先开 [issue](https://github.com/son-gladyso/gestureos/issues)。报 bug 写浏览器/系统、手势、光线、期望与实际状态即可，不需要视频；未经允许不要附他人的录像。

---

## 🤖 给 AI 读的部分

**模块地图：**

| 文件 | 职责 |
| --- | --- |
| `index.html` / `styles.css` | 外壳、布局、视觉 |
| `script.js` | 运行循环、粒子、摄像头生命周期、模式切换（`onModeChange`） |
| `gesture-config.js` | 不可变常量：阈值（`pinch`、`open`、`fist`、`MODE_HOLD_THRESHOLD`）、颜色 |
| `gesture-helpers.js` | 通用工具 |
| `gesture-detector.js` | **纯**手势分类逻辑 |
| `gesture-policies.js` | 画质模式、摄像头上下文检查、错误信息映射 |
| `tests/run-tests.mjs` | config/helpers/detector/policies 单元检查 |
| `scripts/quality-check.mjs` | 严格 UTF-8 与结构完整性检查 |

**规则：**

- `gesture-detector.js`、`gesture-policies.js` 保持纯函数、可独立测试，不要引入 DOM、摄像头或渲染。
- 每次改分类器 / 策略，都要在 `tests/run-tests.mjs` 加合成关键点测试。
- 改摄像头逻辑要覆盖：权限拒绝、无摄像头、重试。
- 不得加入任何上传画面或关键点的代码。
- 不要从阈值测试推出准确率或跨设备有效性；没做的设备检查不要声称做过。
- 本地二进制、编辑器状态、日志、`node_modules`、草稿页面不要进仓库。

**验证：**

```bash
npm run check     # lint + format:check + test（单元测试 + 完整性检查）
```
