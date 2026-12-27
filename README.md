# 英檢單字

給國中生準備全民英檢初級的單字 App。可在 iPad、手機上使用，也能加到主畫面、離線使用。

> **聲明**：本工具為個人學習用，非 LTTC（財團法人語言訓練測驗中心）官方產品，與 LTTC 無關。「全民英檢」為 LTTC 之名稱。

## 功能

- **間隔重複複習（FSRS）**：依照答題結果自動安排下次複習的日期，孩子不需要自己評分
- **每天的流程**：先複習到期的字，再學孩子自己選定數量的新字
- **練習方式**：聽音拼字、看中拼英、看英選中，以及「自動」模式（依熟練度由易到難）
- **其他功能**：手寫練習（Apple Pencil）、程度測驗、單字地圖、查單字、本週單字、家長頁（密碼保護、進度、設定、備份）

## 資料來源與內容

- 本 repo 只含程式碼和 50 字示範內容（`data/sample50.json`，例句與中文皆為自行撰寫）
- 完整字表依據 LTTC 全民英檢初級參考字表（2026/04/29 修訂）。字表與完整內容不在本 repo，只存在使用者自己的電腦，由家長頁「匯入字表檔」載入
- 本週單字：`public/data/weeks.enc.json` 是加密檔，沒有密碼無法讀取。`node tools/build_weeks.mjs` 由本機的 `private/weeks/*.json` 產生（不在本 repo）
- `npm run data`：重新產生 App 讀取的 `public/data/*.json`（需要 Python）
- `python tools/check_words.py data/gept_elementary_official.json data/<檔名>.json`：檢查例句用字是否都在字表內、三句例句的文法是否不同

## 開發

```
npm install
npm run dev      # 本機測試
npm run build    # 打包到 dist/
```

推送到 `main` 分支後，GitHub Actions 會自動打包並發布到 GitHub Pages。
