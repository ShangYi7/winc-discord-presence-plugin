# Discord Presence

在 Discord 狀態上顯示你正在編輯的檔案、專案、Git 儲存庫，以及經過的時間。這個插件參考 [VSCord](https://github.com/leonardssh/vscord) 製作，設定名稱也相同。

![Discord 狀態：專案、檔案、帶有 Winc 小圖示的 Markdown 圖示和經過時間](images/preview.png)

## 需要準備

- Discord 桌面版，要和 Winc 在同一台電腦上執行。網頁版不能用。
- Git（選用），用來顯示儲存庫、分支和 View Repository 按鈕

## 使用方式

安裝並啟用插件，打開專案資料夾和裡面的檔案就會開始顯示。如果 Discord 上沒有出現，請到 Discord 的活動隱私設定開啟活動分享。

按一下狀態列的 Discord，或按 `Ctrl+Alt+Shift+D`，可以：

- 開啟或關閉狀態，只限這次，或在這個專案一律套用
- 連線到 Discord，或中斷連線
- 開啟或關閉隱私模式
- 把自己顯示為閒置

## 設定

編輯、檢視唯讀檔案、閒置、沒有開啟檔案，這四種情況可以各自設定文字和圖片。你也可以加上兩個按鈕、調整多久算閒置，或隱藏特定的專案、儲存庫、擁有者和主機。

文字、圖片和按鈕都能使用這些變數：

| 變數 | 內容 |
| --- | --- |
| `{file_name}`、`{file_extension}` | 檔名和副檔名，例如 `alu` 和 `.v` |
| `{file_size}`、`{line_count}` | 檔案大小和行數 |
| `{current_line}`、`{current_column}` | 游標在第幾行、第幾欄 |
| `{folder_and_file}`、`{relative_file_path}` | 加上資料夾的檔名、在專案裡的路徑 |
| `{directory_name}`、`{full_directory_name}` | 檔案所在的資料夾、從專案開始的資料夾路徑 |
| `{workspace}`、`{workspace_folder}` | 開啟的專案、檔案所在的專案資料夾 |
| `{workspace_and_folder}` | 以上兩者 |
| `{lang}`、`{Lang}` | 語言，寫成 `verilog` 或 `Verilog`。`{LANG}` 會寫成 `VERILOG` |
| `{a_lang}`、`{a_Lang}` | 同上，前面加上 a 或 an。也可以用 `{a_LANG}` |
| `{problems}` | 設定裡的問題文字 |
| `{problems_count}`、`{problems_pluralize}` | 問題數，以及 `problem` 或 `problems` |
| `{problems_count_errors}`、`{problems_count_warnings}` | 錯誤數和警告數。另外還有 `{problems_count_infos}` 和 `{problems_count_hints}` |
| `{git_owner}`、`{git_repo}` | 儲存庫的擁有者和名稱 |
| `{git_branch}`、`{git_url}` | 分支、儲存庫的網址 |
| `{git_host}`、`{git_resource}` | 含連接埠和不含連接埠的主機。另外還有 `{git_port}`、`{git_protocol}` 和 `{git_href}` |
| `{app_name}`、`{app_id}` | `Winc` 和 `winc` |
| `{icons}`、`{lang_icon}` | 圖片用：圖示資料夾、語言的圖示名稱 |

## 隱私

- 看得到你 Discord 狀態的人，也會看到檔名和專案名稱。按鈕 1（View Repository）預設關閉；開啟後會顯示 Git 儲存庫的網址，私有儲存庫也一樣。不想公開的話，可以開啟隱私模式、在設定裡隱藏該專案或儲存庫，或保持按鈕 1 關閉。
- 插件會移除 Git 網址裡的 token 和使用者名稱。
- 插件要有檔案權限，Winc 才會在你開啟文件時啟動它，同時把文件全文傳給它。插件只拿來算行數，不會儲存或傳送全文。
- 狀態只會傳給你電腦上的 Discord。語言圖示由 Discord 從 GitHub 上的 VSCord 儲存庫載入，Winc 圖示則從 winc.si 載入。
- 你在選單裡選的專案開關和隱私模式，會存在使用者設定資料夾的 `winc-discord-presence/state.json`。

## 和 VSCord 的差別

- 沒有偵錯狀態，因為 Winc 不會告訴插件什麼時候在偵錯。
- 一段時間沒有操作編輯器就算閒置，因為 Winc 不會告訴插件視窗是否失去焦點。
- 問題數只算已開啟的檔案，而且語言伺服器要支援 pull diagnostics。不支援時 `{problems}` 會是空的。
- 沒有編輯器名稱清單。想顯示成別的名稱，請填自己的 Discord 應用程式 ID。
- 每個 Winc 視窗各有一條連線，要顯示哪一個由 Discord 決定。

## 其他語言

Winc 的插件概覽會依介面語言自動載入說明，並將內文連結顯示為純文字，無法直接點擊。想閱讀其他語言版本，請從已安裝插件的 `⋯` 選單開啟 `README` 分頁，或在 GitHub 檢視對應檔案：

- [English (`README.md`)](README.md)
- [简体中文 (`README.zh-CN.md`)](README.zh-CN.md)
