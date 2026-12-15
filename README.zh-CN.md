<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="ClipForge — 开源 AI 爆款短视频高精度采集与自动剪辑引擎" width="100%" />
</p>

# ClipForge

<p align="center">
  <strong>开源 AI 爆款短视频高精度采集与自动剪辑引擎</strong><br/>
  将文章、脚本资料、播客 SRT 字幕与本地素材，一键转化为高完播率短视频：自动拆解爆款分镜、动态关键词高亮 ASS 字幕、FFmpeg 渲染管线、剪映（CapCut）可二次精修草稿与内置深色 Web Studio 工作台。
</p>

<p align="center">
  <a href="./README.md">English</a> ·
  <a href="#快速上手">快速上手</a> ·
  <a href="#内置-web-studio-工作台">Web Studio</a> ·
  <a href="#ai-多模型接入">AI 多模型接入</a> ·
  <a href="#cli-命令参考">CLI 参考</a>
</p>

---

## 为什么做 ClipForge？

市面上大多数自动剪辑脚本有三个致命问题：**环境巨重（动辄数 GB Python/CUDA 依赖）**、**成片呆板像 PPT**、**黑盒渲染出片后根本没法微调**。

**ClipForge** 用极简架构一次解决这三个痛点：

- **零第三方运行时依赖**：基于 Node.js 20+ 原生能力开发，克隆即用、零供应链负担；
- **高精度资料与素材采集**：
  - 支持导入 Markdown / TXT / URL 网页正文 / 带时间戳的播客 SRT 字幕；
  - 自动识别核心数据锚点、反常识钩子句、痛点句与高频关键词，计算 **3 秒钩子评分**；
  - 自动探测本地视频/图片/音频分辨率、时长、音轨与静音停顿（支持 Jump-Cut 静音切片），无 `ffprobe` 时自动启用内置图片头解析优雅降级。
- **爆款结构化导演引擎（AI 增强 + 离线零门槛双模式）**：
  - 内置 **6 大分类爆款模板**：`hook-pain-solution`（黄金3秒钩子→痛点→解法→CTA）、`listicle-fast`（快节奏 Top N 盘点）、`story-twist`（悬念→冲突→反转→金句）、`product-launch`（开源/新品炸场宣发）、`podcast-clip`（播客 SRT 高能切片）、`versus-breakdown`（A vs B 硬核实测对比）；
  - 自动生成 **3 风格黄金开场钩子**（数据震撼型 / 反常识冲突型 / 原文金句）与 **多平台发布包**（封面大字文案、抖音/小红书/B站/YouTube 标题、推荐 Hashtag 标签、置顶互动评论话术）；
  - 支持接入 **任意 OpenAI 兼容模型**（OpenAI / DeepSeek / 通义千问 / Ollama 本地模型）及 TTS 语音合成；
  - **没有 API Key 也能 0 门槛跑通全流程**（内置高精度本地规则编导引擎，全流水线编排实测 `~5ms`）。
- **爆款动态高亮 ASS 字幕**：
  - 自动按 `9:16`（抖音/快手/视频号/Reels/Shorts）、`16:9`（B站/YouTube）、`1:1`（小红书）配置防遮挡安全区；
  - 自动为关键数字与核心卖点注入变色+放大高亮样式，并生成第 1 镜顶部吸睛标题条。
- **人物全方位识别与单目录全自动开剪（`clipforge auto <folder>`）**：
  - 自动识别混合素材目录中的人物口播主镜、人物特写、动作空镜、产品录屏、BGM 与转场 SFX 音效，自动推断景别（特写/半身/全景/录屏）与机位角度，按专业 A/B-Roll 节奏交替混剪。
- **全生态外部剪辑软件联动与调用（`clipforge engines`）**：
  - **FFmpeg 无人值守直出 MP4**（含智能裁切、Ken Burns 运镜、ASS 动态字幕烧录、SFX/BGM 混音与 `-14 LUFS` 响度标准化）；
  - **剪映专业版 / CapCut**：自动探测本机草稿箱目录，安全写入独立新草稿并支持一键拉起打开；
  - **DaVinci Resolve / Final Cut Pro**：原生导出标准 **`FCPXML 1.10`**（`timeline.fcpxml`）；
  - **Adobe Premiere Pro / Shotcut / Kdenlive**：原生导出标准 **`XMEML v5`**（`premiere-project.xml`）；
  - **自定义外部软件钩子**：支持用 `{timeline}` / `{fcpxml}` / `{capcutDir}` 占位符直接调用任意外部剪辑软件或 CLI 渲染器！

---

## 快速上手

### 环境要求
- **Node.js `>= 20.0.0`**
- **可选**：系统 `PATH` 中安装 `ffmpeg` / `ffprobe`（用于本地直接渲染 MP4 与深度媒体探测）
- **可选**：任意 OpenAI 兼容大模型 API Key

### 1. 克隆并运行验证测试

```bash
git clone https://github.com/yiyikingyi-hub/clipforge.git
cd clipforge
npm test
```

### 2. 5 秒跑通完整演示流水线（无需 API Key）

```bash
node ./bin/clipforge.mjs build ./examples/sample-brief.md \
  --out ./dist-demo \
  --template hook-pain-solution \
  --aspect 9:16 \
  --theme cyber-gold
```

执行完成后，将在 `./dist-demo` 生成全套生产级产物：
- `brief.json` — 高精度采集分析报告（钩子评分、关键词、信息密度切片）
- `storyboard.json` — 爆款分镜脚本、多平台标题建议与爆款评分明细
- `timeline.json` — 毫秒级四轨时间轴（视频/配音/字幕/BGM）
- `subtitles.ass` & `subtitles.srt` — 带关键词变色高亮与安全区边距的字幕文件
- `render.ps1` & `render.sh` — 可直接执行的 FFmpeg 成片渲染脚本（加上 `--render` 可当场生成 `output.mp4`）
- `capcut-draft/` — 剪映 / CapCut 兼容草稿工程目录

### 3. 结合自己的本地素材一键渲染 MP4

```bash
node ./bin/clipforge.mjs build ./your-script.md \
  --assets ./your-footage-folder \
  --out ./dist-video \
  --aspect 9:16 \
  --silence-cut \
  --render
```

> **提示**：可在素材文件夹中放入可选的 `asset-tags.json`（如 `{ "broll/demo.mp4": ["ai", "效率", "剪辑"] }`），进一步提升镜头语义匹配精度；文件名中包含 `bgm` / `music` / `beat` 的音频会自动归类为背景音乐轨。

---

## 内置 Web Studio 工作台

一条命令启动深色专业剪辑风本地工作台：

```bash
npm run studio
# 或自定义端口
node ./bin/clipforge.mjs studio --port 4173
```

浏览器打开 `http://127.0.0.1:4173`：
1. 粘贴文章/脚本文档/SRT 字幕（或点右上角 **加载示例资料**）；
2. 选择爆款模板、画幅与字幕主题，点击 **智能拆解 & 生成时间轴**；
3. 查看 **爆款评分、多平台标题建议与可视化四轨时间轴**；
4. 直接在网页里微调任意镜头的口播台词与时长并实时刷新时间轴；
5. 一键导出全套工程包（含 ASS/SRT 字幕、FFmpeg 渲染脚本与剪映草稿）。

---

## AI 多模型接入

通过环境变量配置（绝不在代码中硬编码密钥）：

```powershell
# PowerShell 示例（支持 OpenAI / DeepSeek / 通义千问 / 本地 Ollama）
$env:CLIPFORGE_API_KEY = "你的_API_KEY"
$env:CLIPFORGE_BASE_URL = "https://api.openai.com/v1"
$env:CLIPFORGE_MODEL = "gpt-4o-mini"

# 开启大模型编导 + TTS 配音 + 直接渲染 MP4
node ./bin/clipforge.mjs build ./examples/sample-brief.md --assets ./footage --tts --render
```

---

## CLI 命令参考

| 命令 | 说明 |
| :--- | :--- |
| `clipforge build <source>` | 完整流水线：采集 → 爆款导演 → 时间轴 → ASS/SRT → FFmpeg 脚本与剪映草稿导出 |
| `clipforge ingest <source>` | 单独分析资料与媒体素材库，输出钩子评分、关键词与素材清单 |
| `clipforge studio` | 启动本地深色 Web Studio 可视化工作台 |
| `clipforge templates` | 查看所有爆款结构模板、画幅预设与动态字幕主题 |
| `clipforge doctor` | 检查 Node.js、FFmpeg/FFprobe 与 AI 模型配置状态 |

---

## 开源协议与贡献

- 采用 [MIT License](./LICENSE) 开源协议，个人与商业项目均可自由使用与二次开发。
- 欢迎通过 Issue / Pull Request 贡献新的爆款模板、字幕视觉主题、剪辑软件导出器（Premiere / DaVinci Resolve）或素材采集插件，详情见 [CONTRIBUTING.md](./CONTRIBUTING.md)。