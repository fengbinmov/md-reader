# Markdown 预览

在项目面板中打开 **Markdown 预览**，搜索文件名或路径。保存后约两秒更新。

> 新建或移动文件后，点击「刷新」。点击「目录」可显示或隐藏章节导航。

| 操作 | 适用场景 | 显示效果 |
| --- | --- | --- |
| 全图 | 查看完整流程 | 自动比较横排和竖排，选择更易读的布局。 |
| 适宽 | 阅读长图 | 图表宽度随面板变化。 |
| 放大 | 查看细节 | 使用整个预览面板，可拖动查看局部。 |

## Mermaid

```mermaid
flowchart LR
 A[进入港口] --> B{有船票吗？}
 B -->|是| C[登船]
 B -->|否| D[前往售票处]
```

```mermaid
sequenceDiagram
 玩家->>船长: 出示船票
 船长-->>玩家: 欢迎登船
```

默认显示全图，自动比较横排、竖排和适用的折行布局。全图模式只缩小，不超过原始尺寸（100%）。缩放后点击百分比恢复全图。Mermaid runs locally (see mermaid-LICENSE).

## 阅读功能

| 内容 | 操作 |
| --- | --- |
| 项目文档 | 点击相对链接切换 |
| 网络地址 | 点击复制 |
| 本地图片 | 使用相对路径 |

## Markdown Reader

Search project files in the dock. Save to update the preview. Refresh after adding files. Raw HTML and remote images are disabled.

复杂流程图和状态机支持自动布线。鼠标移到节点或箭头上可追踪相关路径。其他语法使用 Mermaid 原生布局。

Dense diagrams use elkjs for automatic edge routing (see elk-LICENSE.md). Hover a node or connection to follow its path.

Uses markdown-it (see markdown-it-LICENSE).
