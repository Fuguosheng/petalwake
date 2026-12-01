# Petalwake 维护指南

## 项目结构

- Petalwake 是基于原生 JavaScript 和 three.js r187 的 WebGL2 飞行游戏。`index.html` 定义页面和 import map，`src/main.js` 负责加载和主循环。浏览器通过 HTTP 直接加载 ES modules，three.js 运行时位于 `vendor/three/`。升级 three.js 时同步核对 vendored 文件、扩展模块以及 npm 依赖版本。
- `src/player/` 负责飞行、相机和输入，`src/game/` 负责降落、配送、特技和 HUD，`src/ui/` 负责首页和游戏界面的样式、本地化、加载提示及日志。`src/world/` 放置地形和场景，`src/fx/` 实现尾流和粒子，`src/core/` 管理渲染流程和启动资源，`src/shaders/` 放置共享 GLSL。
- 保持改动与任务范围一致，沿用现有模块和数据格式。调整主循环、着色器或渲染资源时，留意低画质和手机路径，并避免在每帧引入可复用的大对象分配。

## 常见改动

- 输入变化同时检查桌面和手机。桌面键盘、指针锁定鼠标和手柄在 `src/player/input.js` 汇合，手机触控在 `src/player/touch-input.js`，手机样式在 `src/ui/phone.css`。调整公共控制行为时，同步检查游戏内操作提示和 `README.md` 的操作说明。
- 新增或修改玩家可见文字时，同时维护简体中文和英文。静态文字沿用 `index.html` 中的 `data-zh` / `data-zh-title`，动态文字沿用 `src/ui/i18n.js`，地点和着陆点译名在 `src/ui/world-text.js`。保留已有资源 ID 和存档键的兼容性。
- 地形和城镇从 `tools/terrain/`、`tools/town/` 的生成源修改。城镇建模、落位和打包按 `tools/town/README.md` 操作。只重烘受影响的资源，并提交运行时所需的相关产物。
- 启动资源变更后，运行 `node tools/startup-manifest.mjs` 更新 `src/core/startup-sizes.js`。涉及手机烘焙的原始资源变更后，使用安装了 NumPy 和 Pillow 的 Python 运行 `python tools/bake-phone.py`，同步更新 `assets/phone/` 和 `src/core/phone-assets.js`。涉及启动加载或压缩时，同时核对源目录与 Pages 产物的资源路径和加载进度。

## 验证和发布

- 从仓库根目录运行 `python tools/serve.py`（或使用 `python3`），在支持 WebGL2 的 Chrome 打开 `http://localhost:6280`。`npm start` 使用 `python3`，系统只有 `python` 命令时可直接运行脚本。
- 按改动选择浏览器验证。启动与本地化检查冷加载、首页语言切换和刷新后的语言选项。玩法检查起飞、加速、减速及受影响的交互。触控检查手机横屏、旋转后恢复及摇杆与按键的多点操作。渲染检查正常飞行视角和受影响的画质选项。查看控制台报错和资源请求失败。
- 发布相关改动运行 `npm run build:pages`，输出在 `dist/`。验证压缩资源或路径改动时，用静态 HTTP 服务预览 `dist/`，并检查加载器能读取产物。`dist/` 是本地构建输出，实际部署须在任务授权范围内。

## Git 工作流

- 修改前查看 `git status --short --branch`。保留已有改动，按路径暂存本次任务涉及的文件。`dist/`、`.deploy/`、`.wrangler/`、本地环境、`.env` 和原始生成素材按 `.gitignore` 处理，避免提交凭据。
- 提交前检查 `git diff --cached` 和 `git diff --cached --check`。沿用现有历史中简短的英文动词开头提交标题，并在交付时提供提交哈希、验证结果和任何未完成的验证。
- Git 推送和部署按当前任务的授权执行。推送前核对目标远程、分支及将一并推送的本地提交。
