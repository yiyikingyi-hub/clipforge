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
  <a href="#快速上手">快速上手</a> ·
  <a href="#多剪辑软件联动">多软件联动</a> ·
  <a href="#web-studio-工作台">Web Studio</a> ·
  <a href="#cli-命令参考">CLI 参考</a> ·
  <a href="#路线图">路线图</a>
</p>

---

## 为什么做 ClipForge？

大多数自动剪辑工具存在三个核心痛点：**动辄数 GB 的 Python/CUDA 重型环境**、**画面呆板像 PPT**、以及**黑盒渲染出片后无法在专业软件里二次精修**。

**ClipForge** 基于纯 Node.js 20+ 构建（**0 第三方运行时依赖**）：只需丢入一个混合素材文件夹，即可自动识别人物、分镜、字幕与音效，产出标准 **5 轨时间轴**，并无缝交付给 **FFmpeg**、**剪映专业版 / CapCut**、**DaVinci Resolve** 或 **Adobe Premiere Pro**。

| 能力维度 | 常见自动剪辑脚本 | ClipForge v0.4 |
| :--- | :--- | :--- |
| **部署体积与依赖** | 2–5 GB Python + PyTorch | **零运行时依赖**（Node.js 20+，打包仅 ~99 kB） |
| **人物与语音识别** | 随机拼接，不懂镜头语言 | **自动识别人物特写、口播主镜、录屏、空镜、BGM/SFX + Whisper 自动转 SRT** |
| **剪辑节奏与字幕** | 呆板 PPT 式切换 | **BGM 节拍卡点吸附（`--beat-sync`）、A/B-Roll 交替混剪、6 大模板与高亮 ASS 字幕** |
| **二次精修能力** | 黑盒 MP4，改不了轨道 | **同步产出剪映草稿 + 达芬奇 FCPXML 1.10 + Premiere XMEML v5 + FFmpeg** |
| **外部软件与批量流水线** | 手工导入繁琐 | **探测本机软件、安全同步草稿、一键拉起、自定义 CLI 与 `clipforge watch` 无人值守批处理** |
| **AI 与离线可用性** | 强绑定昂贵云端接口 | **无 API Key 也能 5ms 离线跑通；支持任意 OpenAI 兼容模型与 Ollama** |

---

## 动态工作流预览

<p align="center">
  <img src="./docs/assets/workflow-demo.svg" alt="ClipForge v0.4 节拍卡点与多软件调度演示" width="100%" />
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

一条命令启动极简深色本地工作台：

```bash
npm run studio
# 浏览器打开 http://127.0.0.1:4173
```

- **双模式创作区**：在「脚本/字幕创作」与「单目录全自动开剪」之间一键切换，支持拖拽导入 `.md` / `.txt` / `.srt`。
- **交互式分镜与人物素材库**：可视化查看自动识别的人物特写、口播主镜、空镜与 SFX，支持 3 风格 3 秒钩子一键切换与分镜增删调序。
- **实时多画幅预览器**：支持 `9:16` / `16:9` / `1:1` 实时预览、防遮挡安全区辅助线、运镜动效与倍速播放。
- **一键调用外部剪辑软件**：可视化展示本机已就绪剪辑软件，点击即可直出 MP4、同步剪映草稿或导出达芬奇/Premiere 工程。

---

## CLI 命令参考

| 命令 | 说明 |
| :--- | :--- |
| `clipforge auto <folder>` | 单目录全自动发现脚本 + 人物/空镜/BGM/SFX 素材，支持 `--beat-sync`/`--transcribe` 并调用外部软件 |
| `clipforge watch <dir>` | 监听根目录，自动批量处理每一个拖入的新拍摄子目录 |
| `clipforge transcribe <media>` | 调用本地 Whisper 或 OpenAI 兼容 API 将视频/音频自动听写为标准 SRT |
| `clipforge build <source>` | 采集文章/脚本/SRT/URL，编排分镜并输出全生态工程文件 |
| `clipforge engines` | 自动探测本机已安装的剪辑软件与草稿箱路径 |
| `clipforge ingest <source>` | 单独分析文本与素材的人物/景别标签 |
| `clipforge studio` | 启动本地 Web Studio 工作台（默认端口 `4173`） |
| `clipforge templates` | 列出 6 大爆款结构模板、画幅预设与动态字幕皮肤 |
| `clipforge doctor` | 检查 Node.js、FFmpeg/FFprobe、本机剪辑软件与 AI 接口配置 |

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
- [ ] 可选无版权空镜素材库与语义向量检索插件
- [ ] OpenTimelineIO (OTIO) 导出器与社区模板市场

---

## 开源协议与贡献

- 采用 [MIT License](./LICENSE) 开源协议，个人与商业项目均可自由使用与二次开发。
- 欢迎通过 Issue / Pull Request 贡献新模板、字幕皮肤或剪辑软件适配器，详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。