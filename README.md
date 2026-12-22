# UI Contact Sheet

> **一卷铺尽天下招式，熔炼百家经文，成就无上 UI。**

世间好 UI，从不是凭空悟出来的，而是看遍百家绝学、拆解千般细节后的融会贯通。丢给 AI 一组网址和你的采集要求，它会模拟手机主动探访目标网站：拉出首页起手式与二/三级全页长图，顺手拆解菜单展开、二级菜单、Cookie 弹窗、筛选抽屉与局部细节，再自动铺进离线无限画布与单文件评审页。自由缩放拖拽、分类筛选、固定基准站同台对比，一键开启**同步滚动**——谁家首屏克制、谁家交互丝滑，一滚便知。

> **The mobile web, developed onto one giant interactive light table.**

Photographers lay every frame onto a contact sheet to spot magic at a glance. Now you can do the same with live mobile websites—without lifting a finger. Drop a batch of URLs in chat and let your AI scout capture full-page screenshots, pop open menus, submenus, cookie banners, and interactive states, then pack everything into a zoomable offline canvas, a sync-scroll comparator, and a single shareable HTML file. **You bring the URLs and the taste. AI brings the contact sheet.**

![UI Contact Sheet 的四站并排评审界面](docs/preview.png)

*图中四个站点均为仓库自带的虚构样例。演示包含长图、Cookie 提示、菜单、二级菜单和局部设计裁剪，共 20 张截图。*

---

## 快速体验

环境要求：Node.js 22.12 或更高版本。Windows 默认使用系统已安装的 Edge，其他系统默认使用 Chrome；也可以通过环境变量 `BROWSER_PATH` 指定任意 Chromium 系浏览器可执行文件路径。

```sh
git clone https://github.com/seldomappple-ux/ui-contact-sheet.git
cd ui-contact-sheet
npm ci
npm run demo
```

运行完成后，直接用浏览器打开 `output/demo/share.html` 即可体验。演示仅访问仓库内的本地 HTML，不需要任何网站账号或模型密钥。重新运行会覆盖 `output/demo/`，自己的采集项目请使用其他输出目录。

评审页面内置三种视图：

- **并排对比**：左侧切换页面分类，支持固定基准站并自由勾选参与对比的其余站点；开启**同步滚动**后按页面相对进度对齐，可随时关闭独立滚动。
- **无限画布**：鼠标拖动平移，滚轮缩放纵览全局，双击任意截图查看原图。
- **评审表**：按站点集中查看设计观察与借鉴建议，点击标签直接定位到对应截图。

## 交给 AI 自动采集

让支持执行本地命令的 AI 助手读取 [SKILL.md](SKILL.md)，或将整个仓库放入助手的技能目录（目录名为 `ui-contact-sheet`）。之后直接在对话中发送需求与网址即可，例如：

> 用 UI Contact Sheet 对比下面几个网站的手机版。第一个是基准站。采集首页、首次访问、Cookie 提示、菜单、二级菜单和一个商品详情。找出各站值得借鉴的细节，最后给我一份能直接转发的 HTML。

在这段话后附上目标网址。AI 负责探索页面、规划点击路径并撰写设计观察；本地脚本负责按步骤执行截图、拼图、构建画布与校验。

## 手动配置与采集

整个流程也可以不依赖 AI，直接通过配置文件运行。在项目中新建 `output/review/sites.json`，将网址替换为实际目标（基准站可选，需要时放在数组第一项）：

```json
[
  { "id": "home", "name": "我的站点", "group": "基准", "url": "https://example.org/" },
  { "id": "other", "name": "参考站", "group": "参考", "url": "https://example.com/" }
]
```

依次执行采集、构建、单文件打包与离线校验：

```sh
npm run capture -- output/review
npm run build -- output/review
npm run share -- output/review
npm run check -- output/review output/review/share.html
```

默认配置会采集首次访问视口图与首页长图。如需采集菜单、弹窗、子页面或局部裁剪，可参考 [点击步骤示例](examples/demo/sites.json) 与 [评语及局部裁剪示例](examples/demo/review.json)。每条 `tasks` 配置依次为截图 ID、分类名、操作步骤数组与是否长图；同站点任务共享页面状态，可用 `home` 回到入口页；不同站点之间使用独立的浏览器上下文隔离。

### 输出文件

| 文件 / 目录 | 说明 |
| --- | --- |
| `share.html` | 单文件离线评审包，已内嵌原图与缩略图，直接转发即可打开 |
| `index.html` 与 `images/` | 本地分文件查看版，两者需放在同一目录下使用 |
| `overview.jpg` | 所有站点的首屏拼图总览 |
| `manifest.json` | 供脚本与画布读取的截图索引数据 |

## 范围、安全与测试

- **视口与采集限制**：默认模拟 `390 × 844` 手机视口（像素比 2），基于 Chromium 渲染，与真实手机端可能存在细微差异。当前仅保存静态画面，暂不录制动效或视频。超长页面默认最多截取 `14,400` CSS 像素，发生截断时会自动标记；存在访问限制或未完成加载的页面需人工复核。
- **合规与安全**：仅采集有权访问和使用的页面，只运行可信来源的配置文件。`share.html` 内含截图、评语及公开网页的来源链接，对外发送前请先核对页面内容与链接参数。实际采集产物请保存在 `.gitignore` 已忽略的 `output/` 目录下。
- **自动化测试**：运行 `npm test` 会重新采集本地样例，验证两个版本页面的交互功能，并离线解码检查全部内嵌图片。
- **项目记忆说明**：本仓库已接入 Taotaotao Lite，项目记忆存放在 `.agents/` 目录中；正常使用本截图与评审工具无需安装 Taotaotao。

## 许可

[MIT](LICENSE) · 基于 [Playwright](https://github.com/microsoft/playwright)、[Sharp](https://github.com/lovell/sharp) 与 [Panzoom](https://github.com/timmywil/panzoom) 构建。导出页面已保留 Panzoom 的许可声明。
