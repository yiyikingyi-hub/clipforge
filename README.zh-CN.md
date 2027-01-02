<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="ClipForge — 开源 AI 人物全方位识别与多软件自动剪辑引擎" width="100%" />
</p>

<h1 align="center">ClipForge</h1>

<p align="center">
  <strong>零运行时依赖的开源 AI 短视频引擎：自动识别人物与全套素材、生成 A/B-Roll 多轨时间轴，并直接联动剪映 / 达芬奇 / Premiere / FFmpeg。</strong>
</p>

<p align="center">
  <a href="https://github.com/yiyikingyi-hub/clipforge/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/yiyikingyi-hub/clipforge/actions/workflows/ci.yml/badge.svg" />
  </a>
  <a href="https://github.com/yiyikingyi-hub/clipforge/releases/latest">
    <img alt="Release" src="https://img.shields.io/github/v/release/yiyikingyi-hub/clipforge?style=flat&color=2563eb" />
  </a>
  <a href="https://github.com/yiyikingyi-hub/clipforge/stargazers">
    <img alt="Stars" src="https://img.shields.io/github/stars/yiyikingyi-hub/clipforge?style=flat&color=eab308" />
  </a>
  <img alt="Node >= 20" src="https://img.shields.io/badge/node-%3E%3D20-22c55e?style=flat" />
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0-18181b?style=flat" />
  <a href="./LICENSE">
    <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-71717a?style=flat" />
  </a>
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="#ai-助手原生-skillcodex--claude-code--cursor">Agent Skill</a> ·
  <a href="#模板画廊与可复用风格蓝图">模板画廊</a> ·
  <a href="#增量补丁撤回与成片质量体检">补丁与质检</a> ·
  <a href="#多剪辑软件联动">多软件联动</a> ·
  <a href="#cli-命令参考">CLI 参考</a>
</p>

---

## 第一次使用

安装 Node.js 20 或更高版本，在项目目录运行 `npm run studio`，打开终端显示的网址。点击 **一键体验**，用内置脚本离线生成时间轴，无需 API 密钥或自备视频。没有素材时，画面使用动态卡片。导出 MP4 需要 FFmpeg。

1. 点击 VIDEO 轨上的镜头调整时长，或在分镜导演台修改旁白。
2. 点击 **另存草稿**。此后的分镜修改自动保存在当前浏览器。下次使用相同地址和端口打开 Studio，选择草稿并点击 **打开**。
3. 点击 **导出全套工程** 生成字幕和剪辑工程。若修改了原始脚本，需重新点击 **开始智能剪辑** 才会重新生成分镜。

草稿包含脚本文本、分镜、设置与本机素材路径。恢复时会重新读取素材并重建时间轴。清除浏览器数据会删除草稿，重要项目请另行导出。在共享电脑上使用后，可删除草稿。

### 调整镜头顺序

- 在 VIDEO 轨拖动镜头到目标镜头的左半边或右半边，金色标记显示插入位置。也可用 Tab 聚焦镜头，再按 Alt + ← / →。触屏设备可使用分镜卡片的上移和下移按钮。
- 选中镜头后点击 **复制镜头**，副本会插在原镜头后。旁白、时长和运镜设置可单独修改。重建时素材会重新匹配，节拍吸附可能调整切点。
- **撤销 / 重做** 保留最近 30 次排序、复制、新增和删除操作。移动后修改的文字会跟随镜头。此记录不包含文字或时长修改，重新生成项目、打开草稿或刷新页面后清空。请先下载要保留的 MP4。

### 在浏览器里生成和下载 MP4

1. 安装支持 libass、libx264 和 AAC 的 FFmpeg，确保终端能运行 `ffmpeg -version`，然后重启 Studio。
2. 用 **一键体验** 或自己的本机素材生成时间轴。在 **生成 MP4** 中选择 **快速**，点击 **生成视频**。竖屏预览为 540×960，横屏为 960×540。可以取消正在进行的渲染。
3. 播放检查字幕和节奏。确认后选择 **原尺寸** 再次生成，点击 **下载原尺寸 MP4**。请在编辑或关闭页面前下载。没有旁白或音乐素材时，视频包含静音音轨。

浏览器只保留当前结果。渲染在本机完成，同一时间支持一个任务，超时为 5 分钟。若时间轴过期，请重建。没有 FFmpeg 或需要处理长视频时，可导出全套工程，在装有 FFmpeg 的电脑上运行渲染脚本。

## 为什么做 ClipForge？

大多数自动剪辑工具存在三个核心痛点：**动辄数 GB 的 Python/CUDA 重型环境**、**画面呆板像 PPT**、以及**黑盒渲染出片后无法在专业软件里二次精修**。

**ClipForge** 基于纯 Node.js 20+ 构建（**0 第三方运行时依赖**）：只需丢入一个混合素材文件夹，即可自动识别人物、分镜、字幕与音效，产出标准 **5 轨时间轴**，并无缝交付给 **FFmpeg**、**剪映专业版 / CapCut**、**DaVinci Resolve** 或 **Adobe Premiere Pro**。

| 能力维度 | 常见自动剪辑脚本 | ClipForge v0.10 |
| :--- | :--- | :--- |
| **部署体积与依赖** | 2–5 GB Python + PyTorch | **零运行时依赖**（Node.js 20+，打包仅 ~124 kB） |
| **AI 编程助手原生协作** | 需手工记忆复杂命令 | **内置 `SKILL.md` + `AGENTS.md`，直接交由 Codex CLI / Claude Code / Cursor 调度** |
| **增量微调与安全撤回** | 每次改稿只能整条重跑 | **带版本号乐观锁的原子 `patch`、结构化回执、`diff` 与一键 `undo` 回滚** |
| **风格沉淀与复用** | 每次重新调参 | **原创 `.cfbp.json` 可复用风格蓝图，支持从已有时间轴或参考视频一键提取节奏** |
| **出片前自动质检** | 盲剪黑盒，容易压边/空镜重复 | **0–100 成片质量体检（`inspect`）+ FFmpeg 关键帧拼图 `contact-sheet.png`** |
| **二次精修与多软件联动** | 黑盒 MP4，改不了轨道 | **同步产出剪映草稿 + 达芬奇 FCPXML 1.10 + Premiere XMEML v5 + FFmpeg** |
| **AI 与离线可用性** | 强绑定昂贵云端接口 | **无 API Key 也能 5ms 离线跑通；支持任意 OpenAI 兼容模型与 Ollama** |

---

## AI 助手原生 Skill（Codex / Claude Code / Cursor）

仓库内置开箱即用的跨助手操作规范 [`skills/clipforge/SKILL.md`](./skills/clipforge/SKILL.md) 与 [`AGENTS.md`](./AGENTS.md)。直接用 **OpenAI Codex CLI**、**Claude Code**、**Cursor** 或 **Antigravity** 打开本项目，用自然语言下达需求即可：

> *“扫描 `./my-shoot` 目录，套用 `viral-fast-cut` 蓝图开启 BGM 卡点自动剪成 9:16，做一次质量体检，如果开头超过 3 秒就用 patch 裁到 2.4 秒，并同步写入剪映草稿与达芬奇工程。”*

AI 助手将严格按 **环境探测 → 粗剪成片 → 质量体检 → 原子补丁微调 / 撤回 → 多软件交付** 的可追溯闭环执行。

---

## 模板画廊与可复用风格蓝图

<p align="center">
  <img src="./docs/assets/templates-gallery.svg" alt="ClipForge 6 大爆款叙事模板与可复用蓝图视觉画廊" width="100%" />
</p>

剪出一条爆款节奏后，可以一键抽离成便携的 **ClipForge 风格蓝图（`.cfbp.json`）**，沉淀切镜节奏、A/B-Roll 比例、运镜转场、字幕主题与卡点参数，下期直接复用：

```bash
# 查看内置蓝图（viral-fast-cut / tech-explainer / podcast-highlight）
node ./bin/clipforge.mjs blueprint list

# 从已有输出目录、timeline.json 或一条参考成片 MP4 中提取可复用风格蓝图
node ./bin/clipforge.mjs blueprint extract ./dist-demo --out ./my-style.cfbp.json

# 下一次拍摄直接套用同一套节奏与视觉风格
node ./bin/clipforge.mjs auto ./next-shoot --blueprint ./my-style.cfbp.json --out ./next-out
```

---

## 增量补丁撤回与成片质量体检

像改代码一样精准迭代视频时间轴——每次修改都经过 **修订版本号校验（防误覆盖）**、输出 **操作回执**、自动写入 `.clipforge/history/` 快照，并同步重编译 ASS/SRT、FFmpeg、剪映草稿、达芬奇与 Premiere 工程：

```bash
# 1. 出片前质量体检（0–100 评分 + 可选 FFmpeg 关键帧拼图验收）
node ./bin/clipforge.mjs inspect ./dist-demo --contact-sheet --write-report

# 2. 对时间轴做原子化增量微调（如收紧开头到 2.4 秒、下调 BGM 音量）
node ./bin/clipforge.mjs patch ./dist-demo \
  --expected-revision 1 \
  --actor codex \
  --reason "收紧黄金3秒开头并优化背景音闪避" \
  --ops '[{"op":"trim","clipId":"v-1","durationMs":2400},{"op":"set-bgm","volumeDb":-18,"ducking":true}]'

# 3. 查看修订日志或一键撤回最近修改
node ./bin/clipforge.mjs history ./dist-demo
node ./bin/clipforge.mjs undo ./dist-demo --steps 1
```

**预览剪辑前请升级至 v0.10.0 或更高版本。** 旧版即使加上 `--dry-run` 也可能直接应用修改。给上面的 `patch` 命令加上 `--dry-run --json`，即可查看差异 `diff` 和预期时间轴 `timeline`，不会写入文件或历史。确认后去掉 `--dry-run`，保留原来的 `--expected-revision`，以便发现预览后发生的版本冲突。

`trim` 的入点和出点使用非负的素材时间（毫秒）。例如 `"inMs": 500, "outMs": 2500` 会截取两秒。只修改 `inMs` 时，须在原出点前保留至少 400 毫秒。时间参数无效时会返回 `INVALID_OP`，整批修改均不写入。

### 字幕重排与阅读速度检查

用 `inspect --json` 查看 `quality.metrics.subtitleReadability`，可按字幕 ID、开始时间和每秒可见字符数定位偏快的字幕。中文超过每秒 9 字、其他语言超过每秒 20 个字符会提示，不计空白字符。速度提示不扣分，时间无效或超出项目范围会导致质检不通过。

以下操作按文本长度重新分配字幕时间，保留画面和字幕原文，会覆盖所选范围内的手动计时。请使用 `timeline.json` 中的当前版本号和分镜 ID。省略 `sceneId` 可处理整个项目。

```bash
node ./bin/clipforge.mjs inspect ./dist-demo --json
node ./bin/clipforge.mjs patch ./dist-demo --expected-revision 1 --ops '[{"op":"retime-subtitles","sceneId":"scene-1"}]'
node ./bin/clipforge.mjs undo ./dist-demo --steps 1 --dry-run --json
```

**撤销预览需要 v0.9.0 或更高版本。** 旧版即使加上 `--dry-run` 也可能真的撤销。先核对当前版本 `currentRevision`、目标版本 `targetRevision` 和补丁编号 `patchIds`，确认后去掉 `--dry-run` 再执行。`--steps` 默认为 1，必须是正整数且不能超过历史记录数。遇到 `HISTORY_CONFLICT` 时，请先对照 `clipforge history ./dist-demo` 和 `timeline.json` 检查项目。

---

## 动态工作流预览

<p align="center">
  <img src="./docs/assets/workflow-demo.svg" alt="ClipForge 节拍卡点与多软件调度演示" width="100%" />
</p>

---

## 系统架构

```mermaid
flowchart LR
  IN["混合文件夹 / MD / SRT / URL"] --> SUB["高精度内容与人物素材识别\n(人物 · 景别 · 角度 · SFX)"]
  SUB --> DIR["爆款叙事导演引擎\n(6 大模板 · 离线/BYOK 大模型)"]
  DIR --> TL["A/B-Roll 匹配器 & 5 轨时间轴 IR\n(视频 · 配音 · 字幕 · 音效 · BGM)"]
  TL --> ASS["动态高亮 ASS / SRT 字幕引擎"]
  TL --> BR["多剪辑软件调度桥接"]
  BR --> FF["FFmpeg 直出 MP4 / 渲染脚本"]
  BR --> CC["剪映 / CapCut 草稿安全同步"]
  BR --> DR["达芬奇 / FCP (FCPXML 1.10)"]
  BR --> PR["Premiere / Shotcut (XMEML v5)"]
  TL --> ST["本地极简 Web Studio"]
```

---

## 快速上手

### 环境要求
- **Node.js `>= 20.0.0`**
- **可选**：系统 `PATH` 中安装 `ffmpeg` / `ffprobe`（用于本地直出 MP4、静音切片与黑帧避让）
- **可选**：任意 OpenAI 兼容 API Key（默认离线零门槛即可使用）

### 1. 克隆并运行验证测试

```bash
git clone https://github.com/yiyikingyi-hub/clipforge.git
cd clipforge
npm test
```

### 2. 单目录全自动识别并开剪（推荐）

把脚本（`.md` / `.txt` / `.srt`）、人物口播、人物特写、产品录屏、动作空镜、BGM 与转场音效放在同一个目录中：

```bash
# 自动识别全部素材与脚本，开启 BGM 节拍卡点，安全写入本机剪映专业版草稿箱并打开
node ./bin/clipforge.mjs auto ./my-shoot-folder --out ./dist --beat-sync --engine jianying --launch

# 24 小时批量监听目录：每拖入一个新拍摄文件夹即自动完成剪辑与导出
node ./bin/clipforge.mjs watch ./incoming-shoots --out ./rendered --beat-sync --engine ffmpeg

# 对纯口播视频自动调用本地 Whisper 或 API 听写为带时间戳 SRT
node ./bin/clipforge.mjs transcribe ./host_talking.mp4 --language zh
```

### 3. 仅凭一篇文档 5 秒跑通全流水线

```bash
node ./bin/clipforge.mjs build ./examples/sample-brief.md \
  --out ./dist-demo \
  --template hook-pain-solution \
  --aspect 9:16 \
  --theme cyber-gold
```

每次构建都会一次性输出全套可二次编辑的工业级工程文件：

| 产物文件 | 说明 |
| :--- | :--- |
| `storyboard.json` / `timeline.json` | 爆款分镜脚本与毫秒级 5 轨时间轴 IR |
| `subtitles.ass` / `subtitles.srt` | 适配 9:16 / 16:9 / 1:1 安全区的关键词高亮动态字幕 |
| `render.ps1` / `render.sh` | 跨平台 FFmpeg 渲染脚本（Ken Burns 运镜 + 字幕烧录 + `-14 LUFS` 响度标准化） |
| `capcut-draft/` | 剪映专业版 / CapCut 兼容草稿目录（`draft_content.json` + `draft_meta_info.json`） |
| `timeline.fcpxml` | **FCPXML 1.10** 标准工程（达芬奇 DaVinci Resolve / Final Cut Pro） |
| `premiere-project.xml` | **XMEML v5** 标准工程（Adobe Premiere Pro / Shotcut / Kdenlive） |

---

## 多剪辑软件联动

自动扫描本机已安装的剪辑软件与渲染器，直接调度执行：

```bash
# 探测本机 FFmpeg、剪映专业版、CapCut、达芬奇、Premiere、Shotcut 与 Blender
node ./bin/clipforge.mjs engines

# 导出 FCPXML 1.10 并直接拉起达芬奇
node ./bin/clipforge.mjs auto ./my-shoot-folder --engine resolve --launch

# 通过安全占位符调用任意自定义外部剪辑软件或 CLI 渲染器
node ./bin/clipforge.mjs auto ./my-shoot-folder \
  --engine custom \
  --custom-bin /path/to/editor \
  --custom-args "--import,{fcpxml},--out,{outputDir}"
```

> **安全边界**：写入剪映/CapCut 草稿箱时永远创建独立新目录（`ClipForge_<名称>_<时间戳>`），绝不覆盖你已有的草稿；调用外部软件全程使用参数数组，杜绝 shell 命令注入。

---

## Web Studio 工作台

点击 VIDEO 轨上的镜头，或用键盘选中并确认，输入目标时长（1.2–20 秒）后点击「应用时长」。工作台会重建各轨道并回到该镜头。开启节拍同步时，实际切点可能略有调整。

- 制作照片视频时，把图片放入素材目录并使用 `--assets <目录>`。FFmpeg 按每个镜头的时长执行一次平移或缩放。图片素材（含 GIF）只取首帧，要保留动画请先转成视频。
- 使用 `build --assets <目录> --deep-probe` 和 FFmpeg 检测黑帧区间。优先选择连续无黑帧的片段。若最长可用片段仍不足，FFmpeg 会定格末帧补足时间。有其他可用画面时会跳过全黑素材。若全部素材都是黑屏，请在导出前更换素材。
- 开启背景音乐自动压低后，FFmpeg 根据有 `audioPath` 的旁白音频降低背景音量。仅有文案时不会触发。可通过 `set-bgm` 补丁将 `ducking` 设为 `false` 关闭。
- 同一进程内重复索引素材可复用最多 2,000 条探测记录，通过素材索引的 `summary.cacheHits` 和 `summary.cacheMisses` 查看命中情况。重新启动 CLI 后缓存清空。

一条命令启动极简深色本地工作台：

```bash
npm run studio
# 浏览器打开 http://127.0.0.1:4173
```

- **双模式创作区**：在「脚本/字幕创作」与「单目录全自动开剪」之间一键切换，支持拖拽导入 `.md` / `.txt` / `.srt`。
- **交互式分镜、质检与蓝图导出**：可视化查看自动识别的人物特写、口播主镜、空镜与 SFX，内置实时质量体检分与一键保存 `.cfbp.json` 风格蓝图。
- **实时多画幅预览器**：支持 `9:16` / `16:9` / `1:1` 实时预览、防遮挡安全区辅助线、运镜动效与倍速播放。
- **一键调用外部剪辑软件**：可视化展示本机已就绪剪辑软件，点击即可直出 MP4、同步剪映草稿或导出达芬奇/Premiere 工程。

---

## CLI 命令参考

| 命令 | 说明 |
| :--- | :--- |
| `clipforge auto <folder>` | 单目录全自动发现脚本 + 人物/空镜/BGM/SFX 素材，支持 `--blueprint`/`--beat-sync`/`--transcribe` 并调用外部软件 |
| `clipforge watch <dir>` | 监听根目录，自动批量处理每一个拖入的新拍摄子目录 |
| `clipforge transcribe <media>` | 调用本地 Whisper 或 OpenAI 兼容 API 将视频/音频自动听写为标准 SRT |
| `clipforge build <source>` | 采集文章/脚本/SRT/URL，编排分镜并输出全生态工程文件 |
| `clipforge patch <outDir>` | 带版本号校验的原子增量编辑（`trim`/`split`/`swap-asset`/`update-subtitle`/`set-bgm`/`set-theme`）并重同步全套 NLE |
| `clipforge undo <outDir>` | 从 `.clipforge/history/` 一键撤回最近 N 次修改并重同步全部导出工程 |
| `clipforge history <outDir>` | 查看项目目录的完整修订日志与回执历史 |
| `clipforge diff <tlA> <tlB>` | 结构化对比两个 `timeline.json` 版本的差异 |
| `clipforge blueprint <list\|extract>` | 查看内置风格蓝图，或从时间轴/参考视频提取可复用 `.cfbp.json` |
| `clipforge inspect <outDir>` | 成片质量体检（0–100 评分）并可选生成 FFmpeg 关键帧验收图 `contact-sheet.png` |
| `clipforge engines` | 自动探测本机已安装的剪辑软件与草稿箱路径 |
| `clipforge ingest <source>` | 单独分析文本与素材的人物/景别标签 |
| `clipforge studio` | 启动本地 Web Studio 工作台（默认端口 `4173`） |
| `clipforge templates` | 列出 6 大爆款结构模板、画幅预设与动态字幕皮肤 |
| `clipforge doctor` | 检查 Node.js、FFmpeg/FFprobe、Whisper、本机剪辑软件与 AI 接口配置 |

<details>
<summary><strong>接入 AI 大模型与 TTS 配音（支持 OpenAI / DeepSeek / 通义千问 / 本地 Ollama）</strong></summary>

通过环境变量配置（绝不在代码中硬编码密钥）：

```powershell
$env:CLIPFORGE_API_KEY = "你的_API_KEY"
$env:CLIPFORGE_BASE_URL = "https://api.openai.com/v1"
$env:CLIPFORGE_MODEL = "gpt-4o-mini"

node ./bin/clipforge.mjs auto ./my-shoot-folder --tts --engine ffmpeg --render
```

</details>

---

## 路线图

- [x] 高精度多源采集（Markdown / HTML 正文提纯 / SRT 碎片合并 / 钩子评分与去重）
- [x] 人物与全方位素材自动识别 + A/B-Roll 交替混剪与 SFX 音效轨
- [x] 全生态导出：FFmpeg、剪映/CapCut、达芬奇（`FCPXML 1.10`）、Premiere（`XMEML v5`）
- [x] 本机剪辑软件探测、安全草稿同步与自定义外部软件 CLI 桥接
- [x] BGM 音频节拍点检测与卡点切镜（`--beat-sync`）
- [x] 本地 Whisper / Faster-Whisper / whisper.cpp 与 API 语音转字幕（`clipforge transcribe`）
- [x] 批量文件夹监听无人值守自动出片（`clipforge watch`）
- [x] 原生 AI Agent Skill（`SKILL.md` / `AGENTS.md`）、版本化时间轴补丁撤回、可复用风格蓝图（`.cfbp.json`）与成片质量体检（`clipforge inspect`）
- [ ] 可选无版权空镜素材库与语义向量检索插件
- [ ] OpenTimelineIO (OTIO) 导出器与社区蓝图市场

---

## 开源协议与贡献

- 采用 [MIT License](./LICENSE) 开源协议，个人与商业项目均可自由使用与二次开发。
- 欢迎通过 Issue / Pull Request 贡献新模板、字幕皮肤或剪辑软件适配器，详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。
