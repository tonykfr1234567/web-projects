# 《無盡冬日 Whiteout Survival》新手發展與建築升級優先序策略（含查證來源）

> 本文件依據公開查證之遊戲資料與攻略整理，作為本專案 `config.yaml` 內「建築升級優先序（`building_priority`）」與「日常／循環任務排程（`tasks`）」的唯一設定依據。未查獲明確來源之說法一律不列入。

---

## 一、建築升級核心鐵律：大熔爐優先與前置法

1. **大熔爐（Furnace）為全城最高優先（T0 絕對核心）**
   - 大熔爐決定全城所有其他建築的等級上限，並直接控制新功能、高階兵種（例如 26 級熔爐解鎖 T9 兵種、30 級解鎖火晶時代）與採集效率上限；只要前置條件與資源達標，第一優先永遠先升大熔爐，切忌將所有建築平均升級導致資源卡死。
   - 來源：
     - https://www.whiteoutsurvival.wiki/tw/buildings/%E7%86%94%E7%88%90/
     - https://www.bluestacks.com/blog/game-guides/white-out-survival/wos-furnace-guide-en.html
     - https://www.ldmnq.com/8459/zixun/1015889.html

2. **主建造佇列採「大熔爐 ↔ 大熔爐指定前置建築」交替循環**
   - 每次準備升下一級大熔爐時，先檢查該級要求的指定前置建築（例如 F4 需煤礦廠 Lv.3、F6 需鐵礦廠 Lv.5、F9 需大使館 Lv.8 與軍醫所 Lv.1、F10 需射手營 Lv.9 與科研所 Lv.1；F11 以後幾乎每級都綁定大使館與特定兵營／科研所／指揮部），只升卡住大熔爐的前置建築，達標立刻回頭升大熔爐。
   - 來源：
     - https://www.whiteoutsurvival.wiki/buildings/furnace/
     - https://www.whiteoutsurvival.wiki/tw/buildings/%E7%86%94%E7%88%90/

3. **建築升級完整優先順序清單（對應 `config.yaml` 之 `building_priority`）**
   1. **大熔爐（`furnace`）**：全城等級天花板與時代解鎖核心。
      - 來源：https://www.whiteoutsurvival.wiki/tw/buildings/%E7%86%94%E7%88%90/
   2. **大使館（`embassy`）**：F9 起最頻繁的大熔爐升級前置條件，且能增加盟友「建設／研究幫助」次數與時間縮減量、提高援軍容量。
      - 來源：https://www.whiteoutsurvival.wiki/buildings/furnace/ 、 https://www.ldmnq.com/8459/zixun/1015889.html
   3. **盾兵營（`infantry_camp`）**：三兵營中前排肉盾最關鍵，盾兵坦度不足會導致打野與對戰重傷；在大熔爐解鎖新兵階門檻時優先拉升。
      - 來源：https://www.ldmnq.com/8459/zixun/1015889.html 、 https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html
   4. **科研所（`research_center`）**：提供發展與經濟永久加成，保持不間斷研究。
      - 來源：https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html 、 https://www.ldmnq.com/8459/zixun/1015889.html
   5. **射手營（`marksman_camp`）與矛兵營（`lancer_camp`）**：配合大熔爐前置需求與新兵種階級門檻升級。
      - 來源：https://www.whiteoutsurvival.wiki/buildings/furnace/ 、 https://www.ldmnq.com/8459/zixun/1015889.html
   6. **指揮部（`command_center`）與軍醫所（`infirmary`）**：依出征帶兵上限、大熔爐前置條件與傷兵容量需求適度補齊，不在前期耗費過多通用加速。
      - 來源：https://www.ldmnq.com/8459/zixun/1015889.html
   7. **城內基礎生產建築（伐木場、煤礦廠、鐵礦廠、獵人之家、廚房）**：維持倖存者不凍傷／不生病及滿足大熔爐前置即可，大宗升級資源主要仰賴野外採集與活動獎勵，不盲目衝滿。
      - 來源：https://www.bluestacks.com/blog/game-guides/white-out-survival/wos-furnace-guide-en.html 、 https://www.ldmnq.com/8459/zixun/1015889.html

---

## 二、科技研究優先順序（對應 `research_tech.branch_priority`）

1. **第一優先：發展類科技（`growth`）**
   - 優先研究能解鎖行軍隊伍數量、加快建築速度、加快研究速度、提升野外採集效率與供暖效率的發展／經濟科技，越早點完長期省下的時間越多。
   - 來源：
     - https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html
     - https://www.ldmnq.com/8459/zixun/1015889.html
2. **第二優先：領地／防禦與醫療恢復類（`territory`）**
   - 提升倉庫保護與傷兵治療效率，減少戰損與資源被掠奪風險。
   - 來源：
     - https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html
3. **第三優先：戰鬥類科技（`battle`）**
   - 前期兵種汰換快，不建議在前期把大量資源卡在耗時長的戰鬥科技；中後期高階兵成型後再集中補強前排防禦／生命與主力輸出。
   - 來源：
     - https://www.ldmnq.com/8459/zixun/1015889.html

---

## 三、資源採集與日常任務優先順序（對應 `tasks` 排程）

1. **野外資源採集分階段優先序（`gather_resources`）**
   - **前期缺口**：木材（`wood`）與生肉（`meat`）消耗最大，優先派採集隊前往高等級木材與生肉點。
   - **中後期缺口**：煤礦（`coal`）與鐵礦（`iron`）需求急遽放大（且嚴寒暴風雪開最大火力供暖會大量耗煤），需將煤礦與鐵礦調為高優先採集，離線期間保持採集隊伍滿編在外。
   - **背包資源箱保護**：背包內的非綁定資源箱在真正點擊升級大熔爐前不要提前拆開，避免超過倉庫保護上限遭掠奪。
   - 來源：
     - https://www.bluestacks.com/blog/game-guides/white-out-survival/wos-furnace-guide-en.html
     - https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html

2. **聯盟互助與日常必做循環（`daily` ＆ `events`）**
   - **聯盟幫助與普通資源捐獻（`alliance_help_donate`）**：高頻點擊盟友幫助可互相縮短建造與研究時間，普通資源科技捐獻可累積聯盟幣換取關鍵道具（絕對不花鑽石捐獻）。
   - **體力控管打野獸（`hunt_beasts`）**：設定體力下限（如保留 `120` 體力應對情報燈塔任務），避免體力滿溢浪費，獲取英雄經驗與加速道具。
   - **每日任務、免費招募、信件獎勵與傷兵治療**：定時巡檢領滿活躍度寶箱與免費招募次數，有傷兵立即治療避免軍醫所爆滿死兵。
   - 來源：
     - https://www.bluestacks.com/tw/blog/game-guides/white-out-survival/wos-experts-guide-tw.html
     - https://www.ldmnq.com/8459/zixun/1015889.html
