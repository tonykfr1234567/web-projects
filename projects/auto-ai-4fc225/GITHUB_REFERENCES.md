# GitHub 開源參考專案與優化對照

本專案「光影導師 AI Camera Coach」整理並參考以下 GitHub 開源攝影與構圖輔助專案的設計重點：

| 專案 | 技術棧 | 核心亮點 | 本專案對應與優化 |
| --- | --- | --- | --- |
| [jellydn/ai-photo-coach](https://github.com/jellydn/ai-photo-coach) | React Native + VisionCamera v5 | 即時構圖輔助線與精簡拍攝提示疊加層 | 保留毛玻璃機位高度卡片（`coach-card`），加入等寬數字與清晰按壓回饋 |
| [Aman451645/LumenFilm](https://github.com/Aman451645/LumenFilm) | Android Kotlin Camera2 / RAW / OpenGL ES | 32 組膠片 LUT 色調、離線 AI 構圖教練 | 對應本專案離線 60fps 第一引擎與大師色調預設 |
| [OpenMotionFX/OpenCamera](https://github.com/OpenMotionFX/OpenCamera) | Android RAW / Cinema (C++ / OpenGL ES) | 斑馬紋、波形圖、峰值對焦、手動鎖曝光 | 對應本專案頂部峰值對焦（`🎯 峰值`）、過曝斑馬紋（`🦓 過曝`）與直方圖 |
| [Kenneth-Cho-InfoSec/Optics](https://github.com/Kenneth-Cho-InfoSec/Optics) | Android CameraX | 手動 ISO/快門切換、即時直方圖、峰值對焦 | 對應底部 7 大參數控制艙與 `tabular-nums` 防抖顯示 |
| [Apparence-io/camera_awesome](https://github.com/Apparence-io/camera_awesome) | Flutter (Android / iOS) | 原生影像串流、多鏡頭與精細曝光控制 | 作為 `native-flutter/` 雙軌架構未來擴充外掛參考 |
| [slaycamera/composition-guides](https://github.com/slaycamera/composition-guides) | 構圖資料集（JSON/CSV） | 攝影機高度、角度、距離與構圖指引 | 對應本專案構圖方案與擺姿骨架切換 |

## APK 產出方式說明

本機目前環境未安裝 Flutter SDK 與 Android SDK（僅有 Java 8 與 adb），因此提供兩條免本機大型 SDK 的合法 APK 產出路徑：

1. **PWABuilder 雲端打包（最快取得可安裝 APK）**：以已部署的 `https://ai-camera-coach.pages.dev` 搭配本專案補齊的 `assets/icon-192.png`、`assets/icon-512.png` 直接打包 Android Trusted Web Activity（TWA）APK。
2. **GitHub Actions 自動建置**：已於 `.github/workflows/build-apk.yml` 建立雲端建置工作流，推送至 GitHub 後可自動產出可下載的 APK Artifact。
