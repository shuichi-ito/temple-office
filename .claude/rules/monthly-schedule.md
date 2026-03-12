---
paths:
  - "src/app/(dashboard)/schedule/**"
  - "src/app/api/schedule/**"
  - "src/features/schedule/**"
---

# 月参りスケジュール仮想化パターン

## 基本概念

- 月参り（`scheduleType = 'monthly'`）は `ScheduleTemplate` のルール（`repeatDay`, `effectiveFrom`, `effectiveUntil`）から動的計算する。将来の月参りはDBに保存しない
- DBに保存するのは **完了済み**（`isCompleted = true`）と **例外**（`exceptionType = 'RESCHEDULED'` or `'CANCELLED'`）のみ
- 年回・七日法要・百箇日は従来通りDB保存（仮想化の対象外）

## 仮想スケジュールID

- 形式: `virtual-{templateId}-{yyyy}-{mm}`
- `isVirtualId(id)` で判定する

## 仮想スケジュールの操作

- **編集**: `createMonthlyException({ exceptionType: 'RESCHEDULED' })` で例外レコードを作成
- **キャンセル**: `createMonthlyException({ exceptionType: 'CANCELLED' })` で例外レコードを作成
- **完了**: `materializeVirtualSchedule()` でまず実レコード化してから、通常の完了ロジックを実行
- **フロントエンド**: 仮想IDの場合は楽観的ロック（`updatedAt`）をスキップ。編集/キャンセル/完了後にレスポンスのIDが変わった場合は `router.replace` でリダイレクト

## `getSchedules` の4クエリパターン

N+1問題を回避するため、以下の4クエリでバッチ取得してからマージ・ソートする:

1. 月参り以外をDB検索
2. 月参りテンプレート取得
3. 故人の命日情報取得（上限・除外月算出用）
4. 月参り実レコード取得
→ 仮想計算＋マージ＋結合ソート

## 生成ルール

- **月参り生成上限（50回忌 = 弔い上げ）**: 門徒に紐づく故人のうち最も未来の命日 + 49年の同月末が上限。故人ゼロ件の門徒は仮想スケジュールを生成しない
- **祥月命日の月は除外**: 各故人の命日と同年同月には月参りを生成しない（年11回）。`computeVirtualMonthlySchedules` の `excludeYearMonths` パラメータで制御
- **テンプレート範囲検索**: `findMonthlyTemplatesForRange` は `effectiveFrom`/`effectiveUntil` と日付範囲の重なりで検索し、テンプレート自体の `isActive` でフィルタしない（`effectiveUntil` で制御するため）。ただし門徒の `isActive` でフィルタする（無効化された門徒の月参りは除外）

## 無効化との連携

- **スケジュール一覧と門徒の無効化**: 無効化された門徒のスケジュールはデータを変更せずクエリ時にフィルタする（有効化で自動復帰）。完了済みスケジュールは実績として常に表示する
- **スケジュール一覧と故人の無効化**: 無効化された故人のスケジュールも同様にクエリ時にフィルタする（有効化で自動復帰）。完了済みスケジュールは実績として常に表示する。月参りは門徒に紐づくため故人の無効化の影響を受けない

## `monthlyVisitEnabled` トグルの動作

- OFF→ON: テンプレートがなければ新規作成
- ON→OFF: 既存テンプレートの `effectiveUntil` を設定

## 門徒削除時のスケジュールカウント

- 非月参りDBスケジュール数 + 有効な月参りテンプレート数の合計でチェック（仮想月参りはDBにないため）
