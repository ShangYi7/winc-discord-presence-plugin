# Discord Presence

Shows the file, project, Git repository and elapsed time you are working on in your Discord status. It is based on [VSCord](https://github.com/leonardssh/vscord) and uses the same setting names.

![Discord status showing the project, the file, the Markdown icon with a small Winc icon and the elapsed time](images/preview.png)

## Requirements

- The Discord desktop app, running on the same computer. The browser version does not work.
- Git (optional), for the repository, the branch and the View Repository button

## Usage

Install and enable the plugin, then open a project folder and a file in it. If your status does not appear, turn on activity sharing in Discord's activity privacy settings.

Click Discord in the status bar, or press `Ctrl+Alt+Shift+D`, to:

- Turn your status on or off, for this session or always in this project
- Connect to Discord or disconnect
- Turn privacy mode on or off
- Show yourself as idle

## Settings

You can set different text and images for editing, viewing read-only files, idling and having no file open. You can also add two buttons, change when you count as idle, and hide certain projects, repositories, owners or hosts.

The text, image and button settings accept these variables:

| Variable | Value |
| --- | --- |
| `{file_name}`, `{file_extension}` | File name and extension, `alu` and `.v` |
| `{file_size}`, `{line_count}` | File size and number of lines |
| `{current_line}`, `{current_column}` | Position of the caret |
| `{folder_and_file}`, `{relative_file_path}` | File with its folder, and its path inside the project |
| `{directory_name}`, `{full_directory_name}` | Folder of the file, and its path starting at the project |
| `{workspace}`, `{workspace_folder}` | Open project, and the added folder that contains the file |
| `{workspace_and_folder}` | Both of the above |
| `{lang}`, `{Lang}` | Language as `verilog` or `Verilog`. `{LANG}` gives `VERILOG` |
| `{a_lang}`, `{a_Lang}` | The same with "a" or "an". `{a_LANG}` also works |
| `{problems}` | The problems text from the settings |
| `{problems_count}`, `{problems_pluralize}` | Number of problems, and `problem` or `problems` |
| `{problems_count_errors}`, `{problems_count_warnings}` | Also `{problems_count_infos}` and `{problems_count_hints}` |
| `{git_owner}`, `{git_repo}` | Owner and name of the repository |
| `{git_branch}`, `{git_url}` | Branch, and web address of the repository |
| `{git_host}`, `{git_resource}` | Host with and without the port. Also `{git_port}`, `{git_protocol}` and `{git_href}` |
| `{app_name}`, `{app_id}` | `Winc` and `winc` |
| `{icons}`, `{lang_icon}` | For images: folder of the icons, and the icon name of the language |

## Privacy

- People who can see your Discord status can see the file name and the project name. Button 1 (View Repository) is off by default; if you turn it on, it shows the address of the Git repository, even a private one. To avoid sharing these details, turn on privacy mode, hide the project or repository in the settings, or keep button 1 off.
- The plugin removes tokens and user names from Git addresses.
- Winc starts the plugin with your documents only if it has the file permission, and then passes it their text. The plugin counts the lines and does not store or send the text.
- The plugin sends your status only to the Discord app on your computer. Discord loads the language icons from the VSCord repository on GitHub and the Winc icon from winc.si.
- The plugin saves your project and privacy choices from the menu in `winc-discord-presence/state.json` in your user configuration folder.

## Differences from VSCord

- There is no debugging status, because Winc does not tell plugins when it debugs.
- You become idle after a while without using the editor, because Winc does not tell plugins when its window loses focus.
- The problem count covers only open files and needs a language server that supports pull diagnostics. Without one, `{problems}` is empty.
- There is no list of editor names. To appear under another name, enter your own Discord application ID.
- Each Winc window has its own connection, and Discord chooses which one to show.

## Other languages

Winc's plugin overview loads the README for your interface language automatically and renders links as plain text. To read another language, open `README` from the installed plugin's `⋯` menu or view the files on GitHub:

- [繁體中文 (`README.zh-Hant.md`)](README.zh-Hant.md)
- [简体中文 (`README.zh-CN.md`)](README.zh-CN.md)
