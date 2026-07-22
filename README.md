# Edge Copilot PDF Reading Experiment

Microsoft Edge Copilotサイドバーが、Webアプリ内PDFの本文・Text Layer・補助HTMLコンテキスト・検証用マークアップをどこまで読めるか比較するための最小構成アプリです。製品版PDFエディタではありません。

## 起動方法

```bash
npm install
npm run dev
```

Edgeで表示されたローカルURLを開き、`Sample PDF`リンクから `public/sample-edge-copilot.pdf` を保存して読み込むか、任意のPDFをファイル選択/ドラッグ＆ドロップで読み込んでください。PDFはブラウザ内で処理され、外部サーバーへ送信されません。

## 機能

- Vite + React + TypeScript + Mozilla PDF.js
- Mode A: Canvas Only
- Mode B: Canvas + Text Layer
- Mode C: Canvas + Text Layer + Copilot Context
- 複数ページ、前後ページ移動、ページ番号入力
- Canvasレンダリング、Text Layer選択/コピー、Fit to Width
- ホイールでカーソル中心ズーム、中央ボタンドラッグでパン、25%〜800%ズーム
- Rectangle / Arrow / Cloud / Text comment の検証用マークアップ
- Mode Cで現在ページ本文、マークアップ、座標を読みやすいpreテキストに出力
- DOM検証情報、コピー、JSONテストレポート保存

## Microsoft Edgeでの検証手順

1. アプリをEdgeで開く。
2. サンプルPDFを読み込む。
3. `Canvas Only` を選ぶ。
4. Edge Copilotサイドバーを開く。
5. 下記の共通質問をする。
6. Copilot回答を `Download Test Report` のJSON、または別メモに記録する。
7. `Canvas + Text Layer`、`Canvas + Text Layer + Copilot Context` で同じ質問を繰り返す。

### Copilotへの共通質問

- What is the project code shown in the current PDF?
- What is the stair width?
- What is the required clear width of the door?
- What is the current review status?
- Summarize the current PDF page.
- Are there any markup comments on the current page?
- What does the red cloud markup indicate?
- List all markup types and comments on the current page.

## 判定表

| Test | Mode A | Mode B | Mode C |
|---|---|---|---|
| PDF text recognized |  |  |  |
| Japanese text recognized |  |  |  |
| Drawing meaning recognized |  |  |  |
| Markup type recognized |  |  |  |
| Markup comment recognized |  |  |  |
| Coordinate data recognized |  |  |  |

## サンプルPDF

`public/sample-edge-copilot.pdf` は2ページ構成で、以下の判定用情報を含みます。

- Project code: EDGE-PDF-4729
- Stair width: 1200 mm
- Door clear width: 900 mm
- Review status: Coordination Required
- Stair Detail、Door Width、Fire Compartment
- 英語/日本語のテスト文章
- 簡易階段図形と寸法風表示

再生成する場合:

```bash
npm run generate:sample-pdf
```

## 制約

- OCR、AI API、Copilot API、MCP、バックエンド、DB、認証はありません。
- マークアップはPDFへ焼き込まず、React状態として現在セッション中のみ保持します。
- Cloudは検証用の簡易SVGです。
- サンプルPDFは追加ライブラリなしで生成する最小PDFのため、日本語フォント表示はEdge/PDF.js環境に依存する可能性があります。Copilot検証では任意の日本語PDFも併用できます。
