<p align="center">
  <a href="README.md">English</a> · <strong>繁體中文</strong>
</p>

<p align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Web Projects Hub Icon" />
</p>

<h1 align="center">網頁專案公開作品集（Web Projects Hub）</h1>

<p align="center">
  完整收錄並持續自動同步之公開網頁與互動工具合集：涵蓋 Cloudflare Workers 營運儀表板、101 款離線 PWA 兒童遊戲、Three.js × Blender 3D 北歐空間導覽引擎、ADB 電腦視覺狀態機框架與 Email 簽名檔亮暗預覽器。
</p>

---

## 收錄專案總覽

| 專案資料夾 | 白話介紹與亮點 |
| :--- | :--- |
| [`projects/task-ops-dashboard`](projects/task-ops-dashboard/) | **個人與團隊待辦指揮台**（Cloudflare Workers + D1 + 液態玻璃單頁介面 + Python 同步與匯出工具，附合成示範資料） |
| [`projects/kids-101-offline-games`](projects/kids-101-offline-games/) | **歡樂百款兒童離線遊戲島**（101 款純前端離線小遊戲＋3D 跑酷＋繁中語音導讀＋12 台合成電台＋可選 Cloudflare 統計） |
| [`projects/nordic-3d-campus-tour`](projects/nordic-3d-campus-tour/) | **北歐風格 3D 空間互動導覽引擎**（Three.js + Vite + Blender 4.2 程序化建模腳本 + 69 位合成示範角色） |
| [`projects/adb-vision-autopilot`](projects/adb-vision-autopilot/) | **ADB 電腦視覺狀態機框架**（Python 3.11 + `scrcpy` + OpenCV ROI 比對 + JSON 畫面狀態圖引擎） |
| [`projects/email-signature-previewer`](projects/email-signature-previewer/) | **Email 簽名檔亮暗模式互動預覽器**（一鍵切換亮／暗信箱與 625px／420px 比例，附 3 款合成示範 SVG 橫幅） |
| [`projects/auto-ai-4fc225`](projects/auto-ai-4fc225/) | 自動偵測同步之去敏網頁專案（16 檔） |
| [`projects/auto-esp32-iphone-use-af21ae`](projects/auto-esp32-iphone-use-af21ae/) | 自動偵測同步之去敏網頁專案（38 檔） |
| [`projects/auto-linebot-cd2a0d`](projects/auto-linebot-cd2a0d/) | 自動偵測同步之去敏網頁專案（12 檔） |
| [`projects/auto-web-4f8a5c`](projects/auto-web-4f8a5c/) | 自動偵測同步之去敏網頁專案（16 檔） |

## 自動去敏與同步架構

![自動去敏與同步架構圖](assets/architecture.svg)

1. **自動去敏**：每次同步自動移除真實姓名、員工名冊、真實照片、公司品牌與地址、信箱、金鑰、雲端資料夾 ID、本機路徑與超大二進位檔。
2. **紅隊零洩漏閘門**：提交與推送前必須通過本機與 GitHub Actions 的 `scripts/security_audit.py`，命中任何 1 筆即中止推送。
3. **持續同步**：已整合至午夜 00:00 總中樞排程，任何會話新增或修改網頁專案內容皆會自動同步更新至此公開庫。

## 快速開始（Windows 一鍵檢查）

```powershell
git clone https://github.com/tonykfr1234567/web-projects.git
cd web-projects
python scripts/security_audit.py
```

或直接雙擊根目錄的 `INSTALL.bat`。
