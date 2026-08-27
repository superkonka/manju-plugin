---
name: manju-preprod-eval
title: 漫剧前期评估：风格测试 + 角色定妆 + Element 固化
description: 新小说开拍前，用图像额度低成本锁定画面风格与角色定妆并固化为 Kling 主体，避免视频额度浪费。
whenToUse: 用户给出新小说并担心成片质量时，先走本流程再做剧本/分镜/视频。图像额度充足、视频灵感值紧张时尤其适用。
phases:
  - title: 调性分析
    detail: 从小说提取题材/基调/时间分布/视觉母题/情绪曲线，判断风格走向（都市悬疑 vs 奇幻等）
  - title: 风格候选与测试图
    detail: 提 2-3 个风格方向，用同一名场面（如开场镜头）各生成 1 张 9:16 测试图供对比
  - title: 用户选风格
    detail: 用户看图选定风格，或提出修改方向重出
  - title: 角色定妆
    detail: 从原文提取每角色视觉硬约束（服装/道具/年龄），补全缺失项，按所选风格出定妆图；先主角 3 风格对照再全员
  - title: 定妆确认
    detail: 合成全员总览图（ffmpeg xstack）供用户一次看全，确认或单独返工
  - title: Element 固化
    detail: 确认的定妆图 element_create 固化为 Kling 主体，记录 element_id 到 cast-manifest.json
skills:
  - /klingai
outputs:
  - pipeline/<project>/00-preprod/评估方案.md
  - pipeline/<project>/00-preprod/style-tests/*.png
  - pipeline/<project>/00-preprod/cast/*-定妆.png
  - pipeline/<project>/00-preprod/cast-manifest.json
  - 全员定妆总览图
---

# 漫剧前期评估流程（风格测试 + 角色定妆 + Element 固化）

> 目标：在投入视频额度（灵感值）前，用**图像资源包**低成本锁定画面风格与角色定妆，
> 并把确认后的定妆图固化为 Kling 主体（Element），从源头解决跨镜人脸一致性（上期 SSIM 0.33–0.43 灾难的根因）。

## 为什么先做这个
- 视频生成贵（MCP 灵感值：turbo 5s ≈ 50），图像便宜（CLI 资源包，2k ≈ 8 额度）。
- 风格/定妆是视频质量的乘数：定妆定了，关键帧与视频的一致性才有锚点。
- 用户"担心效果糟糕"时，先出可对比的静态图让用户拍板，比直接烧视频额度试错稳妥。

## 执行步骤（本次实测通过）

### 1. 调性分析
读小说全文，提取：题材、基调（冷峻/温馨/热血）、时间分布（夜戏占比）、核心视觉母题（如玫红防晒衣、佛珠、死湖）、情绪曲线。写入 `评估方案.md`。

### 2. 风格候选 + 测试图
- 提 2-3 个风格方向，每个给出：关键词、匹配度论证、风险。
- 用**同一名场面**（选小说开场最有辨识度的镜头）分别生成 1 张测试图，9:16 竖屏，2k。
- 命令行：`node ~/.dsh/skills/klingai/scripts/kling.mjs image --prompt "<场景+风格后缀>" --aspect_ratio 9:16 --resolution 2k --output_dir pipeline/<project>/00-preprod/style-tests`
- 场景 prompt 必须完整（人物+动作+道具+光线+氛围），只把风格句替换；否则无法公平对比。

### 3. 用户选风格
呈现 3 张测试图，问用户选 A/B/C 或提出修改。可同时附主角 3 风格定妆对照（检验"脸在该风格下的表现力"）。

### 4. 角色定妆
- 从原文提取每角色的**硬约束**（服装颜色/道具/年龄/身份，如李大妈玫红防晒衣+108 佛珠），缺失项按"真实感+辨识度"补全。
- 定妆 prompt 固定格式：`角色定妆图，正面全身立绘，中性浅灰背景。<年龄/性别/身份/面容/服装/道具>。韩漫都市剧风格，干净利落的线稿，高对比戏剧光影，色彩鲜明，现代都市漫剧角色设定图`
- 全部用所选风格同款后缀，保证全剧风格统一。

### 5. 定妆确认
- 用 ffmpeg xstack 合成全员总览图（一行 3-4 人），另出 jpg 预览版，方便用户一张图看完。
- 问用户：全员确认 / 部分返工（点名）/ 整体返工。

### 6. Element 固化
- 确认后的定妆图逐一创建主体：
  `node ~/.dsh/skills/klingai/scripts/kling.mjs element --action create --name "<角色名>" --description "<≤100字人设>" --ref_type image_refer --frontal_image <定妆图> --refer_images <定妆图>`
  （注意：`--refer_images` 必须 1-3 张，只传 frontal_image 会报 1201 错误；可复用同一张。）
- 用 `element --action list` 验证，element_id 记入 `cast-manifest.json`。

## 关键坑（本次踩过）
1. **账号体系分离**：CLI（API Key，资源包）与 MCP（OAuth 黄金 VIP，灵感值）是两个账号，主体互不可见。
   新主体建在 CLI 账号下，后续图像/关键帧须走 CLI；视频走 MCP 需另行充值灵感值。
2. **quota 快照可能延迟显示"无资源包"**：以 `kling.mjs account`（account API）为准，勿信 quota 快照的实时性。
3. **定妆用全身立绘，正面朝前、中性背景**：最利于主体识别与跨镜头复用。
4. **一致性策略配套**：定妆元素 + 场景基准图（每场景一张）+ 尾帧=下镜首帧 + 单镜验证制，缺一不可。

## 产出规范
- `pipeline/<project>/00-preprod/评估方案.md` — 调性/风格论证/定妆表/场景清单/流程记录
- `00-preprod/style-tests/style-<A/B/C>-<风格名>.png` — 风格测试图
- `00-preprod/cast/<角色名>-定妆-<风格>.png` — 角色定妆图 + `全员定妆总览-<风格>.png/.jpg`
- `00-preprod/cast-manifest.json` — `[{name, element_id, cast_sheet, status}]`，后续所有镜头引用 element_id 的唯一数据源

