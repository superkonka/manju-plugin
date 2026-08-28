# manju-plugin

把小说/剧本 → 分镜 → 关键帧 → 视频 → 合成的漫剧生成链路打包成可复用的插件工具集。

## 包含内容

- `src/`：核心脚本
  - `pipeline.mjs`：分镜编排、单镜验证、批量执行
  - `concurrency.mjs`：并发限速、失败重试
  - `consistency.mjs`：基于 ffmpeg 的 SSIM/PSNR 一致性门禁
  - `preview.mjs`：交互式预览页生成
  - `manju-quota.mjs`：额度预检查与分类
  - `manju-manifest.mjs`：Manifest 状态机与重试
  - `manju-build.mjs`：数据驱动 ffmpeg 合成脚本生成
- `manju.config.json`：模型、画幅、并发、额度阈值、目录规范配置
- `workflows/manju-preprod-eval.md`：前期评估工作流（风格测试 + 定妆 + Element 固化）
- `vendor/kling-helper.mjs`：Kling CLI 任务封装辅助脚本

## 安装

```bash
git clone git@github.com:superkonka/manju-plugin.git
cd manju-plugin
```

## 快速开始

```bash
# 预览 Kling 任务 payload（不提交、不扣费）
node bin/manju.mjs image --prompt "竹林晨雾" --dry-run
node bin/manju.mjs video --image https://example.com/a.png --prompt "缓推" --dry-run
node bin/manju.mjs element --name Alice --image https://example.com/a.png --dry-run

# 真实提交任务（需要 ~/.config/kling/.token 或 KLING_TOKEN）
node bin/manju.mjs image --prompt "竹林晨雾" --aspect 9:16 --resolution 2k --out-dir ./out
node bin/manju.mjs video --image ./keyframe.png --prompt "镜头缓推" --duration 5 --out-dir ./out

# 生成前期评估方案与 cast-manifest.json
node bin/manju.mjs preprod --project-dir ./pipeline/sample --project sample --cast ./test/cast-sample.json --scenes ./test/scenes-sample.json

# 生成分镜尾帧衔接计划
node bin/manju.mjs chain --storyboard ./test/sample-storyboard.json --write

# 人工反馈写回 manifest
node bin/manju.mjs feedback --manifest ./manifest.json --shot 1 --decision approve --comment "构图 OK"
node bin/manju.mjs review-summary --manifest ./manifest.json

# 额度检查
node -e "import('./src/manju-quota.mjs').then(m=>m.queryCliImagePack()).then(console.log)"

# 单镜验证：只跑第 2 镜
node -e "import('./src/pipeline.mjs').then(m=>console.log(m.planShotJobs({shots:[{description:'a'}]}, {mode:'single', onlyShot:1})))"

# 生成交互式预览页
node -e "import('./src/preview.mjs').then(m=>m.generatePreview({manifest:{shots:[{description:'demo',status:'image_ok'}]}, outputDir:'.'})).then(console.log)"

# 关键帧一致性检查
FFMPEG_PATH=$(python3 -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())") \
node -e "import('./src/consistency.mjs').then(m=>m.checkSequence(['a.png','b.png'], 0.55)).then(console.log)"
```

## 设计原则

- **单一数据源**：分镜 JSON 同时驱动关键帧、视频、字幕、合成。
- **状态机化**：每镜有明确状态，支持失败重试与断点续跑。
- **单镜验证制**：默认先跑一镜，确认后再批量。
- **一致性优先**：场景基准图 + 尾帧衔接 + SSIM 门禁，避免肉眼返工。
- **成本前置**：图像/视频额度先检查，再提交任务。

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