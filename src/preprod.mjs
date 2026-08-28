/**
 * 前期评估工作流打通
 * 产出 00-preprod/评估方案.md 和 cast-manifest.json
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';

export async function createPreprodPlan({ projectDir, project = 'untitled', styleCandidates = [], cast = [], scenes = [], aspectRatio = '9:16' }) {
  const dir = resolve(projectDir);
  const preprodDir = join(dir, '00-preprod');
  await mkdir(preprodDir, { recursive: true });

  const styles = styleCandidates.length ? styleCandidates : ['电影感写实厚涂', '韩漫都市剧', '3D国漫CG'];
  const styleLines = styles.map((style, i) => {
    const tag = String.fromCharCode(65 + i);
    return '- **' + tag + '. ' + style + '**\n'
      + '  - 测试命令: `node src/kling-image.mjs --prompt "统一名场面 + ' + style + ' 风格" --aspect_ratio ' + aspectRatio + ' --resolution 2k --output_dir 00-preprod/style-tests --filename style-' + tag + '-' + style + '.png`\n'
      + '  - 用途: 同一名场面跨风格对比';
  }).join('\n\n');

  const castLines = cast.length ? cast.map(c => {
    const name = c.name || 'unnamed';
    const desc = [c.age, c.gender, c.identity, c.appearance, c.costume, c.props].filter(Boolean).join('，');
    return '- **' + name + '**\n'
      + '  - 定妆命令: `node src/kling-image.mjs --prompt "角色定妆图，正面全身立绘，中性浅灰背景。' + desc + '。使用统一风格后缀" --aspect_ratio ' + aspectRatio + ' --resolution 2k --output_dir 00-preprod/cast --filename ' + name + '-定妆.png`\n'
      + '  - Element 固化: 确认后执行 `element_create`，ID 写入 00-preprod/cast-manifest.json';
  }).join('\n\n') : '- （未提供 cast，生成阶段需要先从小说提取角色表）';

  const sceneLines = scenes.length ? scenes.map(s => '- **' + (s.name || s) + '**：' + (s.mood || '') + ' / ' + (s.time || '')).join('\n') : '- （未提供场景清单）';

  const md = '# ' + project + ' · 前期评估方案\n\n'
    + '> 由 manju-plugin 自动生成，用于在烧视频额度前先锁定风格与角色一致性。\n\n'
    + '## 目标\n'
    + '1. 用图像额度完成风格 A/B/C 对比\n'
    + '2. 输出统一风格下的角色定妆图\n'
    + '3. 固化 Kling Element，形成 cast-manifest.json\n'
    + '4. 输出场景基准图，供后续关键帧复用\n\n'
    + '## 风格候选\n' + styleLines + '\n\n'
    + '## 角色定妆\n' + castLines + '\n\n'
    + '## 场景清单\n' + sceneLines + '\n\n'
    + '## 顺序\n'
    + '1. 调性分析\n'
    + '2. 风格测试图\n'
    + '3. 用户确认风格\n'
    + '4. 角色定妆\n'
    + '5. 全员总览确认\n'
    + '6. Element 固化\n'
    + '7. 场景基准图\n';

  const manifest = {
    project,
    aspectRatio,
    styleCandidates: styles,
    cast: cast.map(c => ({ ...c, element_id: c.element_id || null, status: c.element_id ? 'element_ready' : 'pending' })),
    scenes,
    createdAt: new Date().toISOString()
  };

  const mdPath = join(preprodDir, '评估方案.md');
  const manifestPath = join(preprodDir, 'cast-manifest.json');
  await writeFile(mdPath, md);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  return { planPath: mdPath, manifestPath };
}
