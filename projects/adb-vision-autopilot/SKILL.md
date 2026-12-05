---
name: adb-vision-autopilot
description: 在 示範工作站電腦的逍遙模擬器（MEmu）上以 adb 背景自動駕駛玩無盡冬日：24/7 不間斷清紅點、識別寬型數字徽章（如 99+）、領獎、禁區範本、遊戲／模擬器自救、錄影學習。取代舊 wos-daily-red-dots 玩法。
---

# 無盡冬日 × 逍遙模擬器（24/7 背景自動駕駛）

## 位置與檔案
- 專案資料夾：`<CLOUD_SYNC_ROOT>/project`
- `adb_bridge.ps1`／`start_bridge.bat`：資料夾信箱橋接（`bridge\cmd.txt` 多行指令 → `bridge\result.txt`／`screen.png`）。支援 `sleep ms`、`__shot [path]`、`__autopilot`（背景啟動自動駕駛）。
- `autopilot.ps1`／`start_autopilot.bat`：本機 24/7 自動駕駛。橋接啟動＝背景隱藏；使用者雙擊 bat＝`-Show` 有視窗。啟動時自動關掉舊的 autopilot，預設無期限持續巡檢（建立 `bridge\STOP` 才會停）。
- `INSTALL.bat`：一鍵還原所有範本與腳本到專案資料夾並啟動背景自動駕駛。
- `record.ps1`／`start_record.bat`：錄製使用者玩法（getevent 觸控＋每 1.5 秒截圖，存 `records\rec_*`）。
- `templates\*.png`：每一步熱載入，不需重開。`furnace.png`：熔爐（藍蘑菇）彩色比對；`ref_main_bar.png`：主城底部判斷。
- adb：`D:\Program Files\Microvirt\MEmu\adb.exe`，serial `127.0.0.1:21503`，套件 `com.gof.china`，解析度 900×1600。

## 已驗證的坑（必讀）
- 路徑含 `[ ]`：PowerShell `Test-Path`／`Start-Process -Redirect*`／`Set-Content` 會把方括號當萬用字元或失敗。一律用 `[System.IO.File]::Exists/ReadAllText/WriteAllText`、`-LiteralPath`、`ProcessStartInfo`。
- `device_commit_files` 可能沿用舊暫存：每次用新檔名 stage 並讀回比對大小。
- 執行中的 ps1 不會吃到新檔：autopilot 要重啟；模板則熱載入。
- 不准跳視窗（使用者規則）：背景執行，只有需要使用者輸入才顯示。
- getevent 座標是橫向原始值：畫面 x = 900 − rawY，畫面 y = rawX。
- 截圖防呆：`[Wos]::Capture` 已加上 `try/catch` 與最小長度檢查，避免偶發 ADB 瞬斷導致背景程序崩潰。

## 自動駕駛規則（每步依序，2026-11-08 實戰升級）
1. **遊戲守護**：`dumpsys window` 焦點不是 `com.gof` → adb 重連 → 仍 offline 用 `memuc start/reboot -i 0` → monkey 重開遊戲。
2. **禁區範本 `deny__*`（門檻 ≤0.70）**：命中就 `BACK`，不點任何東西。目前：退出遊戲對話框、修改編隊、全部撤回、聯盟爭霸賽、聯盟戰爭（`deny__lianmengzhanzheng__82`）、英勇的見證、聯盟商店、聯賽商店、城鎮增益（`deny__chengzhenzengyi__82`，防誤觸隨機遷城／防護罩）、領主指令（`deny__lingzhuzhiling__80`）、寵物技能（`deny__chongwujineng__82`）、英雄詳情（`deny__yingxiongxiangqing__80`，防誤點一鍵脫下或被 3D 動畫困住）。
3. **頁面屬性範本 `meta__*`**：
   - `meta__beibao__80`（背包）、`meta__yingxiongdiantang__82`（英雄殿堂）、`meta__rili__82`（活動日曆）、`meta__zuiqiangwangguo__82`（最強王國）：只點頂部分頁標籤列（`y < 200`）做只讀巡覽消除紅點，避開下方紅字標價、紅色勝利卷軸或背包內物品。
   - `meta__yingxiongliebiao__85`（英雄列表）：只點底部 `y >= 1440` 的「英雄招募」按鈕，不點英雄頭像。
   - `meta__lianmeng__80`（聯盟主選單）：避開左上角「聯盟戰爭」按鈕。
4. **重複範本 `*__rep*`**：命中就一直點（南瓜大侵襲「攻擊 免費」）。
5. **一般範本與綠色領獎按鈕**：
   - 範本：領取、免費、郵件一鍵已讀&領取、刪除所有已讀、繼續（`e_jixu__72`）、戰利品／每日任務綠色「一鍵領取」（`f_yijianlingqu__green__70`）、常規／超值活動頂部左右「紅色驚嘆號 `!`」跨分頁導航（`g_event_excl_right__75`、`h_event_excl_left__75`）、聯盟科技推薦大拇指 `👍`（`i_tech_thumb__78`）與普通肉捐獻（`j_tech_donate_meat__80`）、我的海島／野外返回主城（`a_return_city__82`）。
   - `[Wos]::Buttons` 僅自動偵測**綠色圓角按鈕**（如領取、免費、一鍵領取、全部幫助、銀行已完成取出鑽石），排除一般藍色導覽按鈕（避免誤點未完成任務的「前往」、盟友贈禮買禮包的「前往」或王國移民的「王國列表」）。
6. **雙階段紅點與寬型數字徽章偵測**：
   - 第一階段：標準實心圓紅點（`R>200, G<80, B<80`，10–40px，填色率 >0.55）。
   - 第二階段：16 像素跨白字橋接的寬型與菱形數字徽章（`15–65px × 11–38px, w >= h - 8`，填色率 >0.18），可完整檢出 `聯盟 99+`、`聯盟 4`、`聯盟互助 3`、`聯盟大寶箱 1`（菱形）、`郵件 2` 等帶白字徽章。
   - **主城精準過濾**：在主城（`isMain`，與 `ref_main_bar.png` 差異 `< 5`，精準區分主城與我的海島）時，自動排除畫面中央 3D 建築火光／熔岩與聊天室紅字（`x=120..670, y=110..1450`）、左上頭像、左下聯盟公告旗幟、右側戰爭警報／寵物技能／領主指令、右上付費商城與底部「商店」。
7. **防卡死與安全關閉彈窗**：同畫面同位置最多點 2 次；子頁面最多停留 6 步即退回；無目標就 `BACK`；連續 `BACK` 6 次時點擊頂部安全空白標題列 `(450, 50)`（可關閉任意獎勵／宣傳彈窗且不誤觸背後橫幅）；主城清空等 60 秒再巡下一輪，24 小時不間斷。

## 使用者規則與攻略要點
- 只清紅點、免費領獎、已讀、聯盟互助、普通資源科技捐獻；普通資源可用；綠色領取／免費按鈕可點。
- 絕對不碰：報名、聯盟領地建築／採集（領地→特殊建築僅只讀查看可清紅點）、聯盟爭霸賽、傭兵榮耀、所有商店購買、¥ 人民幣／鑽石／鑰匙付費消耗、隨機遷城、王國移民、領主指令、寵物技能施放。
- 暫停選單（退出／重新開始／繼續）一律按「繼續」，不按退出；已移除舊 `c_tuichu` 範本。
- 有效的學習成果與新範本一律同步更新至 GitHub `tonykfr1234567/private-skills-repo` 與本機 Codex、Claude、Antigravity。
