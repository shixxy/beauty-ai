# BEAUTY AI｜iPad 上傳、部署與持續修改指南

本專案可用 iPad 的 Safari 操作。建議使用 GitHub 保存程式碼、Vercel 部署網站、Supabase 管理資料與 Gemini Edge Function。

## 一、先準備帳號

請先準備並登入：
- GitHub：用來保存及修改程式碼。
- Vercel：用來部署網站並取得公開網址。
- Supabase：用來建立商品資料庫及部署 AI Edge Function。
- Google AI Studio：用來建立 Gemini API Key。

## 二、把專案放進 GitHub（iPad）

1. 在 Safari 開啟 GitHub 並登入。
2. 點選 `+`，建立新的 Repository，名稱可填 `beauty-ai`。
3. Repository 建議設為 Private，避免公開專案設定與程式碼。
4. 在新 Repository 選擇 Add file → Upload files。
5. 先在 iPad「檔案」App 解壓縮 `BEAUTY_AI_fullstack_starter`，再進入解壓縮後的 `beauty-ai` 資料夾。
6. 將資料夾內的檔案及 `src`、`supabase`、`docs` 等資料夾內容上傳至 Repository 根目錄。不要只上傳 ZIP，也不要多包一層 `beauty-ai/beauty-ai/`。
7. 確認根目錄看得到 `package.json`、`index.html`、`src`、`supabase`、`vercel.json`，再按 Commit changes。

若 GitHub 網頁版一次無法上傳整個資料夾，可分批上傳檔案；資料夾需先建立，並逐一上傳其內容。也可使用 GitHub 官方 iPad 支援的檔案編輯介面逐檔新增。

## 三、用 Vercel 部署網站

1. 在 Safari 開啟 Vercel，選擇使用 GitHub 登入。
2. 點選 Add New → Project，匯入 `beauty-ai` Repository。
3. Framework Preset 選 Vite（通常會自動偵測）。
4. Root Directory 設為 `./`。
5. Build Command：`npm run build`。
6. Output Directory：`dist`。
7. 第一次先不填環境變數也可以部署展示版；完成後 Vercel 會提供 `*.vercel.app` 網址。
8. 之後每次將修改 Commit 到 GitHub，Vercel 會自動重新部署。

## 四、連接 Supabase（正式資料與 AI 功能）

1. 在 Supabase 建立新 Project，記下 Project URL、Project Reference 與 anon/publishable key。
2. 開啟 Supabase → SQL Editor，依序執行 `supabase/schema.sql` 和 `supabase/seed.sql`。
3. 在 Vercel 專案 Settings → Environment Variables 新增：
   - `VITE_SUPABASE_URL` = Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = Supabase anon/publishable key
4. 儲存後到 Deployments 重新部署。
5. Gemini API Key 不可放在 `VITE_` 開頭的變數，也不可寫進 React 前端。請只設定在 Supabase Edge Function Secrets。

## 五、部署 Gemini Edge Function

Supabase CLI 的部署步驟通常需要終端機。若目前只有 iPad，可先完成 GitHub/Vercel 網站展示版；Edge Function 可稍後透過支援終端機的雲端開發環境處理。

在可使用終端機的環境中，於專案根目錄執行：

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_API_KEY GEMINI_MODEL=gemini-2.0-flash
supabase functions deploy beauty-ai
```

請勿把真實 API Key 貼在聊天、GitHub 程式碼或公開截圖中。若 Key 曾經公開，請立即撤銷並重新建立。

## 六、如何持續修改

- 小幅文字或樣式：GitHub 網頁版開啟檔案，點鉛筆編輯，Commit changes。
- 多檔案或較大型修改：建議使用支援 Git 的雲端 IDE，再連接 GitHub Repository。
- 每次 Commit 後，Vercel 會自動更新網站。
- 正式上線前，請先在 Vercel Preview Deployment 測試，再合併至正式分支。

## 重要提醒

- 尚未設定 Supabase/Gemini 時，網站以內建示範資料展示，不代表 AI 已可正式運作。
- 目前 seed 商品的價格及部分成分資料為展示用模擬資料，不是即時報價或完整 INCI 成分表。
- 網址匯入、圖片辨識、會員登入、收藏雲端同步及正式商品來源驗證仍需後續開發與測試。
