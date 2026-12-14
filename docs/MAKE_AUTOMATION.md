# Make 自動化流程規劃

Make 不應放在使用者每次點擊 AI 分析的同步關鍵路徑；即時分析由 React → Supabase Edge Function → Gemini → React 處理。Make 適合後台批次匯入、資料檢查與排程更新。

## Scenario A：商品資料匯入與 AI 標準化
1. Trigger：Webhooks > Custom webhook（接收可信任管理端傳來的商品原始文字、來源 URL、來源平台）。
2. HTTP：呼叫 Supabase Edge Function `beauty-ai`，action=`structure_product`。
3. JSON：Parse JSON，驗證 brand/name/country/category/volume_ml/ingredients。
4. Filter：若 price_twd 缺失或為 0，保留原幣價格並標記「待補台幣價格」，不要猜匯率。
5. Supabase：Insert row 到 `products`。
6. Error handler：寫入錯誤紀錄並通知管理者。

## Scenario B：價格與商品資料定期檢查
1. Scheduler：每日或每週執行。
2. Supabase：取得有 source_url 的商品。
3. HTTP：只對允許存取且符合網站條款的官方 API／資料來源查詢。
4. 驗證：確認幣別、容量、商品變體及時間戳。
5. Supabase：更新 price_twd、original_price、updated_at、source_name。
6. 若資料無法核實，保留舊值並標記需要人工檢查。

## Scenario C：分析結果預先整理（選用）
1. Supabase：觸發待分析商品佇列。
2. HTTP：呼叫 Edge Function `beauty-ai`，action=`analyze_product`。
3. Supabase：由受信任後端寫入 `ai_analyses`。
4. 設定重試、速率限制及每日 token 預算。

## 安全與資料品質
- 不要把 Supabase service_role key 或 Gemini API key 放在 Make 前端可見欄位或公開頁面。
- Make connection 儲存憑證；Webhook 加密／驗證簽章，避免公開 URL 被濫用。
- 商品原始資料保留 source_url、source_name、updated_at。
- 不可把 AI 推測當成已核實的成分或商品規格。
- 先使用人工提供的商品資料測試，再考慮網站資料自動擷取；遵守來源網站條款與 robots/存取限制。
