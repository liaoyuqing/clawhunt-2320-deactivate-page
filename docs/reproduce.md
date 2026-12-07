# 复现步骤（2320 注销申请页）

## 0. 环境

- Node.js >= 18（本机实测 v26.13.1、npm 11.20.0）
- 微信开发者工具（本机实测基础库 3.18.2），已登录且未过期
- 首次安装依赖使用国内镜像：

```bash
npm install --registry=https://registry.npmmirror.com
```

## 1. 类型检查与单元测试

```bash
npx tsc --noEmit -p tsconfig.json   # 期望：无输出，exit 0
npx vitest run                      # 期望：7 passed / 47 tests passed，exit 0
```

## 2. 导入工程并构建 npm

工程根目录已含 `project.config.json`（`miniprogramRoot: miniprogram/`、`useCompilerPlugins: ["typescript"]`、
`packNpmManually: true`、`packNpmRelationList` 指向 `miniprogram/package.json`），因此不需要额外的 npm 配置。

```
wechatide -c <client> project_import      --project <项目绝对路径>
wechatide -c <client> open_project_window --project <项目绝对路径>
wechatide -c <client> build_npm           --project <项目绝对路径>
```

`build_npm` 会把 `tdesign-miniprogram` 输出到 `miniprogram/miniprogram_npm/`（该目录已写进 `.gitignore`，
克隆后需自行构建一次）。

## 3. 打开页面

页面入口 `pages/me/deactivate/deactivate` 已排在 `app.json` 的 `pages` 数组第一位，编译后默认打开。
也可用编译模式携带 query 直接进入某个状态（`project.config.json` 的 `condition` 已预置）：

```
state=none          三步流程（默认）
step=precheck       直接进第 2 步，展示 3 条阻断项
state=submitted     冷静期中的已提交视图
state=processing    处理中视图
state=rejected      未通过视图（含不通过原因）
```

命令行方式：

```
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=submitted"
```

## 4. 采集截图

截图必须是模拟器真实渲染（不要手绘、不要改图）。

```
# AC1-1 未滚动：下一步置灰
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "step=notice"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac1-01-notice-top.png --optimize false

# AC1-2 滚到底：下一步可点、提示变绿
wechatide -c <client> automation_element_action --project <项目绝对路径> --action scrollTo --selector "#notice-scroll" --x 0 --y 99999
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac1-02-notice-bottom.png --optimize false

# AC2 前置检查阻断项
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "step=precheck"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac2-01-precheck-blockers.png --optimize false

# AC3 未填短语：提交置灰
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "step=confirm"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac3-01-confirm-blocked.png --optimize false

# AC5 三种状态视图
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=submitted"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac5-01-submitted.png --optimize false
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=processing"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac5-02-processing.png --optimize false
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=rejected"
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac5-03-rejected.png --optimize false

# AC5 撤回二次确认：submitted 视图下调页面 onWithdraw，等弹窗渲染后截图
$fn = Get-Content -Raw -Encoding UTF8 'docs/checks/evaluate-withdraw-open.js'
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=submitted"
wechatide -c <client> automation_evaluate --project <项目绝对路径> --fn-source $fn
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac5-04-withdraw-confirm.png --optimize false

# AC5 撤回成功后回到第一步：把 confirm 替换为「确认」的桩函数跑一次，再截图
$fn = Get-Content -Raw -Encoding UTF8 'docs/checks/evaluate-withdraw-confirm.js'
wechatide -c <client> simulator_open_page --project <项目绝对路径> --page pages/me/deactivate/deactivate --query "state=submitted"
wechatide -c <client> automation_evaluate --project <项目绝对路径> --fn-source $fn
wechatide -c <client> simulator_screenshot --project <项目绝对路径> --path evidence/ac5-05-withdrawn.png --optimize false
```

每张截图前建议先 `simulator_refresh` 再 `simulator_open_page`，保证渲染完成后再截。

## 5. 运行态回读（AC1/AC2/AC3/AC4 的机器可读证据）

页面把关键状态放在 `data` 上，可用 `automation_page_action --action getData` 直接读；
需要在运行时调用页面方法（含 mock wx API）时用 `automation_evaluate`：

```
wechatide -c <client> automation_page_action --project <项目绝对路径> --action getData --data-path "noticeRead"
wechatide -c <client> automation_page_action --project <项目绝对路径> --action getData --data-path "canEnterConfirm"
wechatide -c <client> automation_page_action --project <项目绝对路径> --action getData --data-path "canSubmit"
```

`docs/checks/` 下保存了本次用于取证的 `automation_evaluate` 函数源码（`evaluate-ac1.js` ~ `evaluate-ac5.js`），
用 PowerShell 读文件时必须指定 UTF-8，否则中文参数会乱码：

```powershell
$env:USERPROFILE='C:\Users\Administrator'
$fn = Get-Content -Raw -Encoding UTF8 'docs/checks/evaluate-ac4.js'
& wechatide.cmd -c <client> automation_evaluate --project <项目绝对路径> --fn-source $fn
```

## 6. 常见问题

- **automation_* 报 `Cannot destructure property 'rawPath'` 或 `waitForAutomatorReady timeout`**：
  通常是 WXML 编译失败导致页面没有挂载，先跑
  `wechatide -c <client> compile_wxml --project <项目绝对路径> --file-path "pages/me/deactivate/deactivate.wxml"` 看真实错误。
- **`wx:else` 报 `wx:if not found`**：`wx:elif` 与 `wx:else` 之间不能插入兄弟节点，三步各自用独立的 `<block wx:if>/<block wx:elif>/<block wx:else>` 包住。
- **`property` 名以 `data-` 开头拿不到值**：`data-*` 是 dataset 前缀，组件属性不要用 `dataText` 这类名字，改用 `cleanText`。
- **中文经 `Get-Content` 传给 `--fn-source` 变乱码**：加 `-Encoding UTF8`。
