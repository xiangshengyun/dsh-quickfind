# dsh-quickfind

在 DeepSeek Harness 的对话里按 `Ctrl+F`（macOS 是 `Cmd+F`），直接搜屏幕上的正文，
不用浏览器自带的查找框在整页 UI 里乱跳。

```text
┌───────────────────────────────────────────────┐
│ …对话正文…                                     │
│                                               │
│                        ┌────────────────────┐ │
│                        │ 在对话中查找… 2/17 │ │
│                        └────────────────────┘ │
└───────────────────────────────────────────────┘
```

## 适用场景

**只对桌面版有意义。** Web 版本跑在普通浏览器标签页里，浏览器自带的 `Ctrl+F` 本来就能搜
对话正文，装了只会多出一个范围更窄的查找框。

桌面版没有内置的页内查找，`Ctrl+F` 在装这个插件之前是没反应的 —— 这个插件就是为它做的。

## 安装

从 GitHub 装，无需构建、无原生依赖：

```sh
dsh plugin --profile <profile> add github:xiangshengyun/dsh-quickfind
```

或在应用里：**插件 → 添加插件**，粘贴 `github:xiangshengyun/dsh-quickfind`，安装后启用。

本地目录也可以：

```sh
dsh plugin --profile <profile> add file:/path/to/dsh-quickfind
```

## 用法

| 按键 | 行为 |
| --- | --- |
| `Ctrl+F` / `Cmd+F` | 打开查找框（已打开则聚焦） |
| 输入 | 只改输入内容，**不搜索** |
| `Enter` | 搜索并跳到下一个命中 |
| `Shift+Enter` | 搜索并跳到上一个命中 |
| `↓` / `↑` | 下一个 / 上一个 |
| `Esc` | 关闭并清除高亮 |

第一次 `Enter`（或方向键）才真正执行搜索，之后按键只在命中之间移动。**输入时不搜**是刻意的：
对话很长时逐字全量扫描，开销比省下的那次回车大。

命中用浏览器原生选区显示，所以对话 DOM 不会被改写，消息渲染不会被干扰。搜索跑过一次后
查找框显示 `n/m`；搜不到显示「无匹配」。

## 范围

- 只搜索对话里**当前已渲染**的文本。
- 还没分页加载出来的历史不搜 —— 先往上滚到那条消息，再搜。
- 折叠的过程行不搜，展开后才进入搜索范围。
- 查找框自身不算搜索范围。

这是刻意的取舍：插件只读用户已经能看见的内容，不向宿主套状态，也不会给出"搜到了但你根本看不到"的结果。

## 实现

`client.js` 通过 `window.__ModuleLoader__` 注册浏览器模块，然后往宿主的
`conversation.composer.dock` 列表插槽注入一个条目 —— 和输入框下方的 token / 活动统计
用的是同一个插槽。条目渲染查找框；快捷键是 document 上 capture 阶段的 `keydown`。

搜索遍历 `[data-conversation-scroll]` 里的文本节点，跳过隐藏元素和查找框自身，为每个命中建
`Range`，再通过选中该 Range 并把它滚动到视口中间来"定位"。

`index.js` 导出空的 `apply()` —— 本插件只有浏览器端，Cordis 那半边存在的意义只是让
bundle patch 能插入一行。

## 文件

| 文件 | 作用 |
| --- | --- |
| `package.json` | `dsh.bundle` patch + `dsh.client` 浏览器入口 |
| `cordis.patch.yml` | 向宿主插入 `quickfind` 这一行 |
| `client.js` | 查找框、快捷键、搜索 |
| `index.js` | 空的服务端 `apply()` |
| `locale/*.json` | 宿主展示用的标题/描述 |

## 卸载

```sh
dsh plugin --profile <profile> remove dsh-quickfind
```

## 许可

MIT
