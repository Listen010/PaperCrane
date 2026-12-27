# 参与纸鹤排版

欢迎提交排版案例、模板包、可复现的兼容性问题和代码变更。请用脱敏文本与可公开的图像复现问题。请勿提交账号凭证、未公开稿件、数据库、微信后台截图中的个人信息或来源不明确的第三方付费素材。

## 新增模板和素材

优先在编辑器内制作素材包。标出作者、许可、出处和版本，按[素材与模板](docs/素材与模板.md)检查是否可再分发。更新现有包时保留 ID，并递增版本号。只有示例源文件需要进入 `examples/materials`，维护示例的生成代码位于 `scripts/examples.ts`。

## 修改代码

1. 使用 Node.js 24 或更新版本。在项目根目录执行 `npm ci`。
2. 执行 `npm run dev`。可设置 `DATA_DIR` 指向隔离的临时数据目录。开发时请勿配置生产用的微信或大模型密钥。
3. 给行为改动补一条能复现原问题的测试。用 `npm run format` 格式化代码。
4. 运行 `npm test`、`npm run build`、`npm run build:static`。首次运行浏览器测试前执行 `npx playwright install chromium`，随后运行 `npm run test:e2e`。
5. 若修改排版或复制逻辑，检查 320、375 和 414 像素宽度下的预览，确认原文、图片顺序、撤销和内联样式 HTML。涉及真实微信接口时，应使用具有明确授权的测试账号，避免触发真实发布或群发。

涉及浏览器兼容性和移动布局的改动，另用 `npx playwright install webkit` 安装 WebKit，在未设置 `PW_CHANNEL` 和 `PW_EXECUTABLE` 的终端运行 `npm run test:webkit`。要求 Chromium 剪贴板权限的用例由前一组测试覆盖。

支持通过 `PW_EXECUTABLE` 指定 Playwright 使用的 Chromium 可执行文件，也可设置 `PW_CHANNEL=chrome`。测试默认使用内存数据库，勿将 `E2E_BASE_URL` 指向自己的实际稿件库。

## 提交前

保证贡献可以按项目[Apache-2.0 许可](LICENSE)分发。第三方依赖与资源请保留原作者和许可声明。界面改动请附前后截图与复现步骤，模型规则变更请说明影响的输入类型。敏感安全问题请通过仓库维护者提供的私密渠道报告，不在公开问题中附访问密钥或真实数据。
