# Discord Presence

在 Discord 状态中显示正在编辑的文件、项目、Git 仓库和已用时间。本插件参考 [VSCord](https://github.com/leonardssh/vscord) 制作，沿用它的设置名称。

![Discord 状态：项目、文件、带有 Winc 小图标的 Markdown 图标和已用时间](images/preview.png)

## 要求

- 在同一台电脑上运行 Discord 桌面版，网页版不支持
- Git（可选），用于显示仓库、分支和 View Repository 按钮

## 使用

安装并启用插件，打开一个项目文件夹和其中的文件。如果没有显示状态，在 Discord 的活动隐私设置中开启活动分享。

点击状态栏中的 **Discord**，或按 `Ctrl+Alt+Shift+D`，可以：

- 本次开启或关闭状态，或在此项目中始终开启或关闭
- 连接或断开 Discord
- 开启或关闭隐私模式
- 显示为闲置

## 设置

编辑、查看只读文件、闲置和没有打开文件时的文字与图片都可以修改。还可以设置两个按钮、闲置检测，以及要隐藏的项目、仓库、所有者和主机。

| 变量 | 内容 |
| --- | --- |
| `{file_name}`, `{file_extension}` | 文件名和扩展名，`alu` 和 `.v` |
| `{file_size}`, `{line_count}` | 文件大小和行数 |
| `{current_line}`, `{current_column}` | 光标位置 |
| `{folder_and_file}`, `{relative_file_path}` | 带文件夹的文件名、项目内的相对路径 |
| `{directory_name}`, `{full_directory_name}` | 所在文件夹、从项目开始的文件夹路径 |
| `{workspace}`, `{workspace_folder}` | 打开的项目、文件所在的附加文件夹 |
| `{workspace_and_folder}` | 以上两者 |
| `{lang}`, `{Lang}` | 语言，`verilog` 或 `Verilog`。`{LANG}` 为 `VERILOG` |
| `{a_lang}`, `{a_Lang}` | 同上，前面加 a 或 an，也可用 `{a_LANG}` |
| `{problems}` | 设置中的问题文字 |
| `{problems_count}`, `{problems_pluralize}` | 问题数，以及 `problem` 或 `problems` |
| `{problems_count_errors}`, `{problems_count_warnings}` | 还有 `{problems_count_infos}` 和 `{problems_count_hints}` |
| `{git_owner}`, `{git_repo}` | 仓库所有者和名称 |
| `{git_branch}`, `{git_url}` | 分支和仓库网址 |
| `{git_host}`, `{git_resource}` | 含端口和不含端口的主机，还有 `{git_port}`、`{git_protocol}` 和 `{git_href}` |
| `{app_name}`, `{app_id}` | `Winc` 和 `winc` |
| `{icons}`, `{lang_icon}` | 用于图片：图标目录、语言的图标名称 |

## 隐私

- 能看到你 Discord 状态的人，可以看到文件名和项目名。按钮 1（View Repository）默认关闭；开启后会通过 View Repository 按钮显示 Git 仓库地址，私有仓库也不例外。不想公开的话，可以使用隐私模式、在设置中隐藏项目或仓库，或保持按钮 1 关闭。
- Git 地址中的令牌和用户名会被移除。
- Winc 需要文件权限才能随文档启动插件，并会同时传来文档全文。插件只计算行数，不保存也不发送全文。
- 所有内容只发送给本机的 Discord。Discord 从 GitHub 上的 VSCord 仓库加载语言图标，从 winc.si 加载 Winc 图标。
- 菜单中的选择保存在用户配置目录的 `winc-discord-presence/state.json`。

## 与 VSCord 的差别

- 没有调试状态，因为 Winc 不会告诉插件是否正在调试。
- Winc 不会告诉插件窗口是否失去焦点，一段时间没有操作编辑器即为闲置。
- 问题数来自支持 pull diagnostics 的语言服务器，只统计已打开的文件。没有数据时 `{problems}` 为空。
- 想显示其他应用名称时，填写自己的 Discord 应用 ID。
- 每个 Winc 窗口各有一个连接，由 Discord 决定显示哪一个。

## 其他语言

Winc 的插件概览会按界面语言自动加载说明，并将正文链接显示为纯文本，无法直接点击。要阅读其他语言版本，请从已安装插件的 `⋯` 菜单打开 `README` 标签，或在 GitHub 查看对应文件：

- [English (`README.md`)](README.md)
- [繁體中文 (`README.zh-Hant.md`)](README.zh-Hant.md)
