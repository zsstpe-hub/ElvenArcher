# 精靈射手 ELVEN ARCHER — 科技特效形象網站

虛構公司的深色科技風形象網站，課程練習用，示範五種網頁特效。純 HTML + CSS + JavaScript（ES Modules），不需要後端，可直接部署到 GitHub Pages。

## 五種特效

| # | 特效 | 位置 | 做法 |
|---|------|------|------|
| 1 | 互動粒子 Interactive Particles | 「技術」區 | tsParticles：粒子依距離連線；滑鼠靠近 `repulse` 推散，`restore` 讓粒子離開後聚合回網絡；點擊會新增粒子 |
| 2 | 液態金屬 Liquid Chrome | 首頁背景 | three.js WebGL + 自寫 GLSL：域扭曲雜訊做流體高度場，算法線後反射假環境光成銀色鏡面；滑鼠移動、點擊產生擴散波紋 |
| 3 | 宇宙星空 Starfield | 「願景」區 | Canvas 2D：三層視差星星（會閃爍）、預繪星雲緩慢飄移、隨機流星 |
| 4 | 光速穿越 Hyperspeed | 「體驗」區 | three.js LineSegments + 透視相機（無 WebGL 時改用 Canvas 2D 透視投影）：光線從中心延伸；按住按鈕／空白鍵／長按畫面加速並拉長光線、放大視角，放開減速 |
| 5 | 磁吸按鈕 Magnetic Button | 所有主要按鈕 | 自寫阻尼彈簧物理：游標進入感應範圍時按鈕被吸過去，離開後彈簧回彈 |

## 效能、無障礙與降級

- **prefers-reduced-motion**：系統開啟「減少動態」時自動進入「靜態」模式，每個特效只畫一張靜止畫面，CSS 動畫關閉，磁吸停用；系統設定改變會即時套用。
- **低效能裝置**：依 CPU 核心數、記憶體、省數據模式、是否為觸控裝置決定「高畫質」或「省電」（降低解析度、粒子與光線數量、FPS 上限）。
- **掉幀自動降級**：自動模式下若連續 3 秒低於門檻（高畫質 38 fps、省電 22 fps），自動降一級。
- **不支援 WebGL**：液態金屬改用 CSS 漸層背景；光速穿越自動改用 Canvas 2D 版本（一樣可以按住加速）；其他特效照常運作。
- **除錯**：網址加 `?debug=1`，右下角會列出 WebGL 資訊、各特效是否啟動與錯誤訊息。
- **舊瀏覽器**：tsParticles 4 需要 OffscreenCanvas（Chrome 69+、Firefox 105+、Safari 16.4+），不支援時互動粒子改用 CSS 點陣背景。
- **省資源**：特效接近畫面才載入、看不到就暫停，切到其他分頁也會暫停。
- 右下角「效能」面板可手動切換：自動／高畫質／省電／靜態；網址加 `?quality=low`、`?quality=static` 也可測試。
- 響應式：桌機兩欄、平板與手機單欄，按鈕觸控範圍至少 44px。

## 使用的開源元件（版本已鎖定）

| 元件 | 版本 | 授權 | 檔案 |
|------|------|------|------|
| [three.js](https://github.com/mrdoob/three.js) | 0.188.0 | MIT | `assets/vendor/three/three.module.min.js`、`LICENSE` |
| [tsParticles slim](https://github.com/tsparticles/tsparticles) | 4.6.0 | MIT | `assets/vendor/tsparticles/tsparticles.slim.bundle.min.js`、`LICENSE` |
| [esbuild](https://github.com/evanw/esbuild)（只用於建置） | 0.25.12 | MIT | — |

套件檔都放在 repo 裡，不依賴 CDN；版本紀錄在 `assets/vendor/VERSIONS.json`。字體由 Google Fonts 載入（Sora、Noto Sans TC，SIL Open Font License），載不到時會退回系統字體。

Logo 與圖片為作者提供的素材。

## 本機執行與建置

```bash
npm install          # 安裝鎖定版本的 three、@tsparticles/slim、esbuild
npm run build        # 把套件複製／壓縮到 assets/vendor
npm run check        # 檢查 JS 語法、所有資源路徑都存在、沒有絕對路徑
npm run serve        # 在 http://localhost:8080 預覽（ES Modules 不能用 file:// 直接開）
```

## 部署到 GitHub Pages

1. 把整個資料夾推到 GitHub repo（`assets/vendor` 已建置好，Pages 不用再建置）。
2. 到 repo 的 **Settings → Pages**，Source 選 **Deploy from a branch**，分支選 `main`、資料夾 `/ (root)`。
3. 網址會是 `https://<帳號>.github.io/<repo 名稱>/`。所有路徑都是相對路徑，放在子路徑也能正常載入。
4. `.nojekyll` 讓 GitHub Pages 原樣提供檔案。

## 版本

- `versions/` 保存每個版本的完整快照，`versions/index.html` 列出各版。
- v1.0（2026-12-30）：五種特效、精靈射手線稿 logo、效能面板。
- v1.1（2026-12-30）：光速穿越加 Canvas 2D 降級版、`?debug=1` 除錯面板、資源加版本參數避免快取。
- v1.2（2026-12-30）：磁吸位移加上限，相鄰按鈕不再重疊；效能按鈕移到右下角，不擋頁尾 logo。
- v1.3（2026-12-30）：磁吸位移上限改 16px、按鈕間距加大；修正動畫第一格時間差可能造成的彈跳。
- v1.4（2026-12-30）：技術區三張卡片縮小（總寬 840px、內距減半）並改成半透明，讓後面的粒子露出來；「合作洽詢」按鈕點擊後開啟寄信（信箱在點擊時才組出，原始碼不放明文）。
