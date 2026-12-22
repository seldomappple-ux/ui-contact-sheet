# UI Contact Sheet

**给 AI 一组网址，把手机端的首页、菜单和二级页面铺在一起看。**

Capture mobile web pages and interaction states with Playwright. Compare long screenshots side by side, explore a zoomable canvas and share a single offline HTML file. Includes an AI skill and a local demo.

![UI Contact Sheet 的四站并排评审界面](docs/preview.png)

图中四个站点都是仓库自带的虚构样例。演示包含长图、Cookie 提示、菜单、二级菜单和局部设计，共 20 张截图。

## 先试一次

安装 Node.js 22.12 或更高版本。Windows 默认使用 Edge，其他系统默认使用 Chrome。也可以将环境变量 `BROWSER_PATH` 设为已安装的 Chromium 系浏览器可执行文件路径。

```sh
git clone https://github.com/seldomappple-ux/ui-contact-sheet.git
cd ui-contact-sheet
npm ci
npm run demo
```

用浏览器打开 `output/demo/share.html`。示例只访问仓库内的 HTML，不需要网站账号或模型密钥。重新运行会刷新 `output/demo/`，请把自己的项目放在其他目录。

- **并排对比**　左侧切换页面类型，固定基准站，选择其余站点。同步滚动按页面的相对进度对齐，可随时关闭。
- **无限画布**　拖动平移，滚轮缩放，双击查看原图。
- **评审表**　按站点查看设计观察和借鉴建议，点击标签打开相应截图。

## 交给 AI

让支持本地命令的 AI 助手读取 [SKILL.md](SKILL.md)，或将整个仓库安装到助手的技能目录，文件夹名用 `ui-contact-sheet`。可以直接这样说：

> 用 UI Contact Sheet 对比下面几个网站的手机版。第一个是基准站。采集首页、首次访问、Cookie 提示、菜单、二级菜单和一个商品详情。找出各站值得借鉴的细节，最后给我一份能直接转发的 HTML。

在这段话后附上网址。AI 负责选取页面、规划点击步骤和撰写建议。脚本负责按步骤截图、拼图、构建和检查。也可以自己写配置，整个流程无需调用模型。

## 自己采集

在项目中创建 `output/review/sites.json`，把示例网址换成自己的目标。基准项可选，使用时放在第一项。

```json
[
  {"id":"home","name":"我的站点","group":"基准","url":"https://example.org/"},
  {"id":"other","name":"参考站","group":"参考","url":"https://example.com/"}
]
```

```sh
npm run capture -- output/review
npm run build -- output/review
npm run share -- output/review
npm run check -- output/review output/review/share.html
```

默认截取首次访问和首页长图。要采集其他状态，请参考 [点击步骤](examples/demo/sites.json) 和 [评语与局部裁剪](examples/demo/review.json)。每个 `tasks` 条目依次填写截图 ID、分类、操作数组、是否长图。任务共享页面状态，可以用 `home` 回到入口。每个站点使用独立的浏览器上下文。

| 文件 | 用途 |
| --- | --- |
| `share.html` | 内嵌原图和缩略图，单独发送即可离线评审 |
| `index.html` 和 `images/` | 本地分文件查看，二者需要放在一起 |
| `overview.jpg` | 所有站点的首屏拼图 |
| `manifest.json` | 供脚本读取的截图索引 |

## 范围与检查

模拟 390 × 844 的手机视口，像素比为 2。使用 Chromium 模拟，实际设备的渲染可能不同。保存静态画面，暂不录制动效。超长页面默认最多采集 14,400 个 CSS 像素，截断时会标记。受访问限制或尚未加载的页面需要单独检查。

仅采集有权使用的页面，只运行可信配置。分享文件包含截图、评语和公开网页的来源链接，发送前检查页面内容及链接参数。将实际采集结果存入 Git 忽略的 `output/` 目录。

`npm test` 会重新采集本地样例，检查两个版本的浏览器交互，并离线解码全部内嵌图片。已接入 Taotaotao Lite，项目记忆位于 `.agents/`，使用截图工具无需安装 Taotaotao。

## 许可

[MIT](LICENSE) · 使用 [Playwright](https://github.com/microsoft/playwright)、[Sharp](https://github.com/lovell/sharp) 和 [Panzoom](https://github.com/timmywil/panzoom)。导出页面保留 Panzoom 的许可声明。
