-- 2026-11-27 預處理狀態與計時欄位（已於 04:37 套用到 D1 task-ops-db）
ALTER TABLE todos ADD COLUMN pre_state TEXT DEFAULT '未預處理';      -- 未預處理／預處理中／已預處理・待決策／負責人已決策
ALTER TABLE todos ADD COLUMN pre_started_at TEXT DEFAULT '';         -- Antigravity 開始預處理（UTC ISO）
ALTER TABLE todos ADD COLUMN preprocessed_at TEXT DEFAULT '';        -- 預處理完成
ALTER TABLE todos ADD COLUMN decided_at TEXT DEFAULT '';             -- 負責人 決策（按「標記已決策」或第一次改狀態／決定）
ALTER TABLE todos ADD COLUMN pre_verdict TEXT DEFAULT '';            -- PASS／ISSUES／BLOCKED
ALTER TABLE todos ADD COLUMN pre_doc_url TEXT DEFAULT '';            -- 分析全文 Drive Doc
ALTER TABLE todos ADD COLUMN pre_summary TEXT DEFAULT '';            -- 精簡分析（網頁可展開）
ALTER TABLE todos ADD COLUMN time_note TEXT DEFAULT '';              -- 時間回填備註（查不到的標示）
-- closed_at 不另存：= status 已關閉時的 resolved_at（API 輸出 closed_at）
