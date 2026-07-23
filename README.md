# Edge Copilot PDF Reading Experiment

Microsoft Edge Copilotサイドバーが、Webアプリ内PDFのCanvas、PDF.js Text Layer、補助HTML Contextをどのように扱うかを、同一PDFで比較検証するための最小構成アプリです。Copilotによる読み取りを保証するものではなく、読み取り結果を比較するための検証ツールです。

## 推奨環境

- Node.js 20 LTS以上
- Microsoft Edge 最新安定版
- Edge Copilotでページコンテキストを送信できる設定

社内ポリシーやブラウザ管理設定により、Edgeのページコンテキスト共有が無効化される場合があります。その場合、Mode B/CでもCopilotがDOM内容を参照できない可能性があります。

## 起動・確認コマンド

```bash
npm ci
npm run dev
```

品質確認コマンド:

```bash
npm run lint
npm run test
npm run build
```

EdgeでViteのローカルURLを開き、`Load Sample PDF` を押すと同梱サンプルPDFを直接読み込めます。任意のローカルPDFも、従来どおりファイル選択またはドラッグ＆ドロップで読み込めます。PDFはブラウザ内で処理され、外部サーバーへ送信されません。

## 3モードのDOM上の違い

| Mode | DOM上に置くもの | DOM上に置かないもの |
|---|---|---|
| Mode A: Canvas Only | PDF Canvas、SVGマークアップ | PDF Text Layer、PDF本文HTML、Copilot Context、本文を含むラベル/title |
| Mode B: Canvas + Text Layer | PDF Canvas、PDF.js Text Layer、SVGマークアップ | Copilot Context、PDF本文の重複HTML、マークアップ文章化 |
| Mode C: Canvas + Text Layer + Copilot Context | PDF Canvas、PDF.js Text Layer、SVGマークアップ、Copilot Contextの`pre` | 仮想スクロール、`display:none`、`visibility:hidden`、`aria-hidden=true` |

Mode CのCopilot Contextは高さ約32pxの`pre`として常に全文をDOMに置き、展開/縮小は高さだけを変更します。Mode C以外ではContext DOM要素自体を作成しません。

## 主な機能

- Vite + React + TypeScript + Mozilla PDF.js
- PDF.js Canvasレンダリング、Text Layer選択/コピー
- Select Text / Draw Markupモードの切り替えによる、本文選択とマークアップ描画の分離
- 複数ページ、前後ページ移動、ページ番号入力
- ホイールでカーソル中心ズーム、中央ボタンドラッグでパン、25%〜800%ズーム
- Fit to Width、Reset View
- Rectangle / Arrow / Cloud / Text comment の検証用マークアップ
- Pointer Events対応、pointercancel時の未確定マークアップ破棄
- Mode Cで現在ページ本文、マークアップ、座標を読みやすいpreテキストに出力
- DOM検証情報、コピー、JSONテストレポート保存
- モード別のCopilot回答・評価入力欄

## GitHub Actions CI

GitHub ActionsのCIは実装済みです。`.github/workflows/ci.yml` により、mainへのpushとPull Requestで実行されます。実行環境は `ubuntu-latest`、Node.js 20で、npmキャッシュを使用します。手順は `npm ci`、`npm run lint`、`npm run test`、`npm run build` です。


## GitHub Pages deployment

### 利用者

- 会社PCにNode.jsは不要です。
- Microsoft EdgeでGitHub PagesのデプロイURLを開きます。
- `Load PDF`からローカルPDFを選択して利用します。
- 選択したPDFは、このアプリ自身のサーバーへアップロードしません。
- PDFの処理はブラウザ内で行います。
- Edge Copilotによるページ内容の利用は、Microsoft 365と会社の管理ポリシーに従います。

このアプリはPDFアップロード用のサーバーやAPIを持ちません。コード確認時点で、ユーザーが選択したPDFを外部送信するためのfetch、XHR、WebSocket、フォーム送信は実装されていません。

### 管理者・開発者

mainへマージ後、GitHub上で以下を設定・確認してください。

1. Repository Settingsを開く
2. Pagesを開く
3. Build and deploymentのSourceをGitHub Actionsにする
4. Actionsタブで`Deploy GitHub Pages` workflowを確認する
5. deployment URLを開く

公開URLの形式例: `https://g00dk0nd0u.github.io/pdf_assistant/`

実際のURLはGitHub Actionsのdeployment output、またはSettings > Pagesで確認してください。

### 注意事項

- GitHub Pagesの利用可否はGitHubプランとリポジトリ設定に依存します。
- リポジトリvisibilityは自動変更しません。
- `public`フォルダーへ会社の機密PDFを追加しないでください。
- `public/sample-edge-copilot.pdf`は検証用サンプルだけにしてください。
- GitHub Pagesサイト自体の公開範囲を社内ルールに照らして確認してください。

## Microsoft Edgeでの検証手順

1. `npm run dev` でアプリを起動し、EdgeでローカルURLを開く。
2. Edgeの設定で、Copilotへページコンテキストを送信できる状態か確認する。
3. `Load Sample PDF` を押してサンプルPDFを読み込む。
4. `Canvas Only` を選ぶ。
5. Edge Copilotサイドバーを開く。
6. 下記の共通質問をする。
7. 画面右側の評価入力欄にCopilot回答と判定を記録する。
8. `Canvas + Text Layer`、`Canvas + Text Layer + Copilot Context` で同じ質問を繰り返す。
9. `Download Test Report` でJSONを保存し、モード別の結果を比較する。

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
- 簡易階段図形と寸法風表示

### サンプルPDFの日本語対応状況

同梱サンプルPDFは、フォント埋め込みの再現性とライセンス問題を避けるため英語テキスト中心です。日本語認識を検証する場合は、日本語フォントが正しく埋め込まれた任意のPDFを別途読み込んでください。読めない日本語を同梱PDFに入れて「日本語対応」とは扱いません。

再生成する場合:

```bash
npm run generate:sample-pdf
```

## 既知の制約

- OCR、AI API、Copilot API、MCP、バックエンド、DB、認証はありません。
- マークアップはPDFへ焼き込まず、React状態として現在セッション中のみ保持します。
- Cloudは検証用の簡易SVGです。
- Edge Copilotや組織ポリシーの仕様変更により、同じDOMでも読み取り結果が変わる可能性があります。
- このアプリはCopilotによる読み取り可否を断定せず、3方式の比較検証を支援します。

## 現在のステータス

完了済み:

- 3表示モードの基本実装
- PDF読み込みとページ操作
- ズーム、パン、Fit to Width、Reset View
- Select Text / Draw Markup
- Rectangle / Arrow / Cloud / Text comment
- Pointer Events対応
- pointercancel時の未確定マークアップ破棄
- Canvas描画とText Layer描画の分離
- ページまたはPDF切り替え時の古いText Layer削除
- package-lock.jsonによる依存関係固定
- lint / test / buildの実行環境
- GitHub Actionsによる自動CI

今後の検証項目:

- Microsoft Edge Copilotでの3モード実地比較
- 同じPDF、同じページ、同じ質問を使った比較
- 実際の業務PDFでの検証
- Edgeや組織ポリシーによる結果差の確認
