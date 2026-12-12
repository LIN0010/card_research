# Card Research

手機優先的 React + TypeScript + Vite + Tailwind 線上紀錄 MVP，使用 Supabase Auth／PostgreSQL 保存私人資料。

提供店家機台管理、連續觀測段、跨局出卡、左／右／來源不明、卡匣批次與不確定狀態、修改、永久刪除及有效紀錄的操作歷史、搜尋、CSV／JSON 匯出。未包含離線同步、匯入、預測、機器學習或複雜統計。

手機版採收藏手帳風格與底部導覽，出卡頁以「目前狀態 → 快速紀錄 → 本次卡序」排列；若升級至永久刪除版本，需另外執行新的 SQL，見下方設定。詳見 [UI／UX 重構說明](docs/ui.md)。

## 啟動

需要 Node.js 22.12 以上（建議 24 LTS）。先依 [設定教學](docs/setup.md) 設定 Supabase。既有正式庫已手動套用兩份 migration 時，依 [自動部署設定](docs/deployment.md) 驗證並同步 history，不可重跑 SQL；全新空白專案才依序初始化與升級。

```bash
npm ci
cp .env.example .env.local
# 填入 VITE_SUPABASE_URL、VITE_SUPABASE_PUBLISHABLE_KEY
npm run dev
```

未設定 Supabase 時會顯示設定說明，不假裝已連線。正式建置：`npm run build`；Vercel 設定步驟見設定教學。

## 測試

```bash
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

單元及資料庫測試不需要遠端憑證。資料庫測試在本機 PGlite 執行 PostgreSQL SQL／RLS／RPC；E2E 使用測試 HTTP adapter 與手機尺寸 Chromium。兩者均不能替代實際 Supabase 的登入、寄信與 API 驗收。此次執行結果見 [驗證紀錄](docs/validation.md)。

## 指定樣本的預期結果

| 機台 | 全域原始順序（跨局持續） | 左側原始順序 | 右側原始順序 |
| --- | --- | --- | --- |
| A 店內左台 | 1:049、2:022、3:14P；第2局 4:001 | 1:049、2:022、3:14P | 1:001 |
| B 店內右台 | 1:050、2:046、3:034、4:030、5:049；第2局 6:033、7:016、8:035 | 1:050、2:030 | 1:046、2:034、3:049、4:033、5:016、6:035 |

14P 為簽名，001 與 016 為四星。卡號為文字，保留前綴、零與 P 後綴；P 只提供可手動覆寫的稀有度提示。

## 資料正確性

- 店家 → 機台 → 連續觀測段 → 遊戲局數；換局不重設卡序，不跨機台／觀測段串接。
- 卡匣以裝填批次辨識；不確定是否更換時另開 uncertain 批次。
- 永久刪除會移除該筆卡片、專屬稽核與快取中的卡片內容；原始序號不重排，清單明示缺口。
- 卡號未知以 NULL 與獨立標記保存實際位置，不可跳過後當成完整連續卡序。
- 線上寫入由 PostgreSQL 原子配號並依操作 ID 防止重試重複新增。
- 儲存失敗保留表單；沒有離線持久化，未儲存輸入關閉頁面仍可能遺失。
- RLS 與複合外鍵隔離私人資料，前端不能直接修改資料表。

永久刪除升級及手動 SQL 步驟見 [永久刪除與卡號未知](docs/permanent-deletion.md)。詳見 [架構文件](docs/architecture.md)。原 `docs/database-schema.draft.sql` 已改為遷移來源說明，不再是可執行的舊 schema。
## 自動部署

PR 驗證與 main 的 Supabase migration → Vercel 部署流程、必要 Secrets、Vercel Git 競速處理及既有 migration history 的一次性同步，見 [部署設定](docs/deployment.md)。正式自動化預設關閉；已手動執行的兩份 SQL 不可重跑。

## 歷史紀錄與局數管理

「開始新的一局」需確認，記錄下一張卡仍使用快速出卡表單。歷史紀錄依場次展開，局數、張數及刪除範圍包含被搜尋條件隱藏的卡片。刪除本局或整場都無法復原，請先匯出資料。唯一一局會連同場次刪除，與整場刪除一樣需要二次確認。

- 中間局可保留手動清空標記，或將後續局號往前移。補位只調整局號，首次補位前的局號保存在 `games.original_game_index`。請用固定的 `game_id` 識別局次。
- 刪除最後一局時，若前面有連續手動清空的局，可選擇只刪最後一局，或一併刪除列出的連續清空局。遇到未標記清空的局即停止，即使該局為 0 張。刪到整個場次需再次確認。保留的清空局不能寫入新卡，請先開始新的一局，再記錄或補登。已結束的場次維持結束。保留場次的卡匣批次及序號計數器不回退，刪除留下的缺口不能當作連續出卡。
- JSON 包含空白局及 `cleared_at`。CSV 仍一張卡一列，附加局 ID、原局號與手動清空時間，無卡的局不產生 CSV 列。
- `202612120001_history_management.sql` 及後續的 `202612120002_cleared_game_tail.sql` 需依現有流程人工審核。套用本身不刪除資料。RPC 在使用者鎖內核對局序、卡片版本、批次與場次狀態，若確認的範圍已變動，請重新讀取再確認。回退程式無法還原已永久刪除的資料。
