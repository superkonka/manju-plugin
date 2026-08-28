# DSH 全局插件安装包

这个目录是 `@local/dsh-manju-director` 的源码包，可以作为 DSH Web profile 的全局插件安装。

## 安装方式（当前机器）
1. 把本目录复制或链接到：
   ```
   ~/.dsh/profiles/node_modules/@local/dsh-manju-director
   ```
2. 在 `~/.dsh/profiles/web/cordis.patch.yml` 增加：
   ```yaml
   - insert:
       - id: manju-director
         name: '@local/dsh-manju-director'
         inject: [webServer]
   ```
3. 重启 `pnpm dsh web`。
4. 打开 GUI → Settings → 漫剧导演。

## GUI 能力
- 自动发现当前配置根目录下的漫剧工程
- 按 pipeline / output 分类
- 浏览分镜状态、关键帧、视频
- 查看 manifest JSON
- 打开 preview.html
- 安全限制：只允许 `MANJU_PLUGIN_ROOTS` 内的路径，默认是 `/Volumes/ExpansionDock/Code/漫剧`
