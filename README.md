# manju-plugin

把小说/剧本 → 分镜 → 关键帧 → 视频 → 合成的漫剧生成链路打包成可复用的插件工具集。

## 包含内容

- `src/`：核心脚本
  - 额度预检查与分类（CLI 资源包 / MCP 灵感值）
  - Kling API 直连客户端
  - Manifest 状态机与重试逻辑
  - 数据驱动 ffmpeg 合成脚本生成器
- `manju.config.json`：模型、画幅、并发、额度阈值、目录规范配置
- `workflows/manju-preprod-eval.md`：前期评估工作流（风格测试 + 定妆 + Element 固化）
- `vendor/kling-helper.mjs`：Kling CLI 任务封装辅助脚本

## 安装

```bash
git clone https://github.com/<your-org>/manju-plugin.git
cd manju-plugin
npm install # 无第三方依赖，保留占位以便后续扩展
```

## 环境要求

- Node.js 18+
- 可灵 AI 凭据（推荐使用 ~/.config/kling/.token 或环境变量注入）
- 可选：klingai skill CLI，用于旧版任务流兼容

## 快速开始

```bash
# 1. 检查图像资源包余量
node -e "import('./src/manju-quota.mjs').then(m=>m.queryCliImagePack()).then(console.log)"

# 2. 生成分集合成脚本
node src/manju-build.mjs --storyboard ./pipeline/04-storyboard/ep01.json --outdir ./pipeline/10-edit

# 3. manifest 状态机示例
node -e "import('./src/manju-manifest.mjs').then(async m=>{const mm=await m.ManjuManifest.load('./tmp'); console.log(mm.summary());})"
```

## 目录建议

```
pipeline/
├── 00-preprod/
├── 01-novel/
├── 02-script/
├── 04-storyboard/
├── 05-keyframes/
├── 06-video/
├── 07-voice/
├── 09-subtitle/
└── 10-edit/
```

## 说明

仓库内默认不包含生成产物、角色图、视频和私有余额信息。
