# enbu CLI のリリース

[release-flow](https://github.com/9wick/release-flow) が Git タグと Release PR からバージョンを決めます。Publish はランナー上でビルド前に `apps/cli/package.json` を更新し、統合テスト後に CLI を npm に公開します。バージョン更新のコミットは不要です。

## 初回の設定

1. 管理者は移行 PR のマージ前に、直近の正式版タグ `v0.4.3` から `release` ブランチを作成します。既定ブランチは `main` のままにします。
2. 管理者は GitHub の Settings → Actions → General → Workflow permissions で **Allow GitHub Actions to create and approve pull requests** を有効にします。
3. npm の管理者は移行 PR のマージ前に、`enbu` の [Trusted Publisher](https://docs.npmjs.com/trusted-publishers/) に GitHub Actions を登録します。Organization or user は `9wick`、Repository は `enbu`、Workflow filename は `publish.yml`、Environment は空欄です。Allowed actions では `npm publish` による直接公開を許可します。ベータ版と正式版は同じワークフローで OIDC 認証を使います。
4. 管理者は `release` への変更に PR を必須とし、マージコミットを許可します。初回のチェック実行後に **Release version and notes** を必須チェックに追加します。

## 通常の公開

1. 開発者が変更を `main` にマージすると、Release PR ワークフローが `main` から `release` へのドラフト PR を作成・更新します。並行して Publish がベータ版を公開します。利用者は `npm install -g enbu@beta` で試せます。旧 `next` タグは更新されません。
2. リリース担当者は PR タイトルを `0.5.0` のような正式版番号にします。`v` や接尾辞は付けません。自動提案は直近の正式版の次のパッチです。移行時は既存の `v0.5.0-beta.1` が計算対象外なので、初回の提案は `0.4.4`、ベータ版は `0.4.4-beta.0` から始まります。
3. リリース担当者は PR 本文の次のマーカー内に利用者向けの変更点を記入します。自動更新される変更一覧は公開ノートに含まれません。

   ```markdown
   <!-- release-flow:notes -->
   ファイルのアップロードと PDF 出力に対応しました。
   <!-- /release-flow:notes -->
   ```

4. リリース担当者は PR を Ready for review にし、**Release version and notes** と対象コミットのテスト成功を確認して **Create a merge commit** でマージします。Squash や Rebase は次回の差分判定に必要な履歴を変えます。
5. Publish がマージコミットから `enbu@latest` を公開し、同じコミットに正式版タグと GitHub Release を作成します。担当者は `npm view enbu dist-tags` と GitHub Releases で結果を確認します。

ベータ版のタグはバージョン決定時に作られます。公開に失敗した場合、担当者は原因を解消して同じ Publish 実行を再試行します。公開済みのバージョンは npm への再送を省略します。
