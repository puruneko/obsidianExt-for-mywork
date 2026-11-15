---
id: TASK-32
title: カレンダーを Shadow DOM の入れ物に描き、Obsidian の CSS を入れない
status: Done
assignee: []
created_date: '2026-11-13 04:46'
updated_date: '2026-11-13 16:48'
labels:
  - views
  - 'review:approved'
milestone: m-10
dependencies:
  - TASK-31
references:
  - doc-23
  - >-
    ~/workspace/for-mywork/calendar-for-mywork/project/docs/plans/doc-23 -
    plan-002_calendar-owner-feedback.md
priority: high
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
**なぜ必要か**: オーナーの指摘と指示（2026-11-13。calendar-for-mywork の doc-23 の HTML 版 4 章の A・B、5 章の N2）: ボタンが崩れる・チェック欄が大きく重なる・メニューと吹き出しが右下にずれるのは、Obsidian 本体・テーマの CSS がカレンダーに入ることと、`position: fixed` の基準がずれること。「CSS の上書きは機能全体で発生していて、すべてに対応が必要。iframe は使わない」。まずカレンダーを Shadow DOM の入れ物に入れて、実機で確かめる（この task）。残りの 3 つのビューは TASK-33。

**今の状態**（確かめた事実）:
- カレンダーは `src/obsidian/views/CalendarView.ts:118` で `mount(CalendarView, { target: this.contentEl, props })`。CSS は、`scripts/build-styles.mjs:10-15` が designTokens の `tokens.css` と 5 つのライブラリの `dist/styles.css` とこのリポジトリの `src/styles.css` を 1 つの `styles.css` につなぎ、Obsidian が document に読む。
- `esbuild.config.mjs` の `ignoreCss` は、ライブラリの `import './styles.css'` を空にする（CSS は `build-styles.mjs` がつなぐため）。
- calendar-for-mywork の M11 で、`svelte-calendar-lib` が `cssText`（CSS の文字）を export する。ライブラリの `fixedOrigin` で、浮く部品は Shadow DOM の中でも正しい位置に出る（前提）。

**変える場所**: 新規 `src/obsidian/shadow-mount.ts`・`CalendarView.ts`・`scripts/build-styles.mjs`・`tests/obs-e2e/calendar-look.e2e.ts`（新規）。

**前と後**:

1. 新規 `src/obsidian/shadow-mount.ts`:

```ts
import { mount } from 'svelte'
const HOST_CSS = `:host { all: initial; display: block; height: 100%; font-family: var(--font-interface); font-size: 12px; color: var(--mw-ink); }`
/**
 * container の中に Shadow DOM の入れ物を作り、CSS（cssText）を入れて、部品を描く。
 * 外（Obsidian・テーマ・スニペット）の CSS は中に入らない。--mw-… などの変数は受け継がれる。
 */
export function mountInShadow(container: HTMLElement, component: unknown, props: Record<string, unknown>, cssText: string): Record<string, unknown> {
  const host = container.ownerDocument.createElement('div')
  host.className = 'mw-shadow-host'
  host.style.height = '100%'
  container.appendChild(host)
  const root = host.attachShadow({ mode: 'open' })
  const Sheet = container.ownerDocument.defaultView?.CSSStyleSheet ?? CSSStyleSheet // 別ウインドウでは、そのウインドウの CSSStyleSheet
  const sheet = new Sheet()
  sheet.replaceSync(`${HOST_CSS}\n${cssText}`)
  root.adoptedStyleSheets = [sheet]
  // 中の入力欄で打ったキーを、Obsidian のショートカットに渡さない
  host.addEventListener('keydown', (e) => {
    const t = e.composedPath()[0]
    if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) e.stopPropagation()
  })
  const target = container.ownerDocument.createElement('div')
  target.style.height = '100%'
  root.appendChild(target)
  return mount(component as never, { target, props }) as Record<string, unknown>
}
```

   - 外す（`unmount`）ときは、今のとおり部品を `unmount` し、`container.empty()`（Obsidian の関数）で入れ物の要素も消す。
2. `CalendarView.ts` の `render()`: `mount(...)` を `mountInShadow(this.contentEl, CalendarView, props, cssText)` にする（`cssText` は `svelte-calendar-lib` から import）。描き直すとき（`render()` の最初）は、今の `unmount` の後に `this.contentEl.empty()`。
3. `scripts/build-styles.mjs`: `../calendar-for-mywork/dist/styles.css` を外す（Shadow DOM の中に入れるので、document には要らない）。designTokens の `tokens.css` は残す（変数を document に置き、Shadow DOM に受け継がせるため）。

**場合分け**:
- Obsidian の別ウインドウにカレンダーを出した: その document の `CSSStyleSheet` で作る（別の document の CSS は使えない）。
- テーマのダーク・ライト: `--mw-…` の変数（`body.theme-dark` など）が受け継がれる。

**守ること**: iframe は使わない。カレンダーの操作（ドラッグ・右クリック・チェック・押すと開く）は今のまま動く。

**範囲の外**: ガント・かんばん・ダッシュボード（TASK-33）。

**E2E の場面**（Obsidian 実機。新規 `tests/obs-e2e/calendar-look.e2e.ts`。WebdriverIO は `>>>` で Shadow DOM の中を探せる）:
- カレンダーのビューの `.mw-shadow-host` に shadow root があり、その中に `.cal-root` がある。
- 今日やるのチェックのボタン（`cal-check`）が 16×16px で、`box-shadow` が `none`（Obsidian のボタンの CSS が入っていない）。
- ツールバーの前のボタン（`cal-prev`）の高さが 28px。
- 空いた時間を右クリックすると、メニューの左上が押した位置（x, y + 2）と 4px 以内（右下にずれない）。
- 予定に 0.6 秒マウスを置くと、吹き出しの左端が予定の左端と 1px 以内。
- 今の `calendar-ops.e2e.ts`・`calendar-menu.e2e.ts` が通る（探し方を Shadow DOM の中に直す）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 カレンダーのビューの .mw-shadow-host に shadow root があり、その中に .cal-root がある（実機の E2E）
- [x] #2 今日やるのチェックのボタンが 16×16px で box-shadow が none、前のボタンの高さが 28px（実機の E2E）
- [x] #3 空いた時間を右クリックしたメニューの左上が、押した位置（x, y + 2）と 4px 以内（実機の E2E）
- [x] #4 予定に 0.6 秒マウスを置いた吹き出しの左端が、予定の左端と 1px 以内（実機の E2E）
- [x] #5 styles.css に calendar の dist/styles.css が入っていない（scripts/build-styles.mjs を確かめる）
- [x] #6 今の calendar-ops.e2e.ts・calendar-menu.e2e.ts が、探し方を Shadow DOM の中に直して通る（実機の E2E）
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
目安 90 分（開始 23:42）

## 絶対守る 7 か条（governance-001）
1. テスト・ビルド・E2E のコマンドに | をつながない。ログのファイルに出し、終了コードを見て要約の行だけを読む。
2. ファイルの編集は編集ツール（edit / write）だけ。sed -i・python・cat > で書き換えない。
3. 1 回に 1 つだけ変えて、関係する 1 件のテストだけ動かす。全件は完了の前に 1 回。
4. 同じ失敗が 2 回続いたら再実行をやめ、原因を 1 行で書いてから直す。3 周で直らなければ止まる。
5. 別のプログラムが絡む失敗は、E2E を繰り返さず、そのプログラムだけを一時フォルダで直接動かす。
6. 目安の 2 倍（180 分＝02:42）を過ぎたら止まりの報告を書いて止まる。
7. 長い出力をそのまま取り込まない。

## 前提
- 依存: calendar の dist が `cssText`（export・文字列）と `fixedOrigin` を持つ（確かめ済み）。TASK-31 は Done（レビュー合格）。
- common・calendar の src に mountInShadow は無い（確かめ済み）。このリポジトリに作る。

## 変えるファイル（計画）
1. 新規 src/obsidian/shadow-mount.ts: mountInShadow(container, component, props, cssText)。
2. src/obsidian/views/CalendarView.ts: render() の mount を mountInShadow にする。描き直すとき contentEl.empty()。
3. scripts/build-styles.mjs: ../calendar-for-mywork/dist/styles.css を外す（tokens.css は残す）。
4. tests/obs-e2e/calendar-look.e2e.ts（新規。AC1〜4）。
5. tests/obs-e2e/calendar-ops.e2e.ts・calendar-menu.e2e.ts: 探し方を Shadow DOM の中に直す（AC6）。

## 順番
1. shadow-mount.ts を書く。npm run check は後で 1 回。
2. CalendarView.render を mountInShadow にする。
3. build-styles.mjs を直し、npm run build を 1 回（ログ）。styles.css に calendar の CSS が入っていないことを grep -c で確かめる（AC5）。
4. E2E: calendar-look を書き、1 ファイルずつ動かす。
5. calendar-ops・calendar-menu の探し方を直して、それぞれ 1 ファイルずつ動かす。
6. 完了の前に、単体の全件と E2E の全件を 1 回ずつ。

## 確かめ方
- AC5: grep（styles.css に calendar の CSS の印がない）。
- AC1〜4・AC6: npm run test:obs -- --spec ...（ログ経由）。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
訂正: 計画の「開始 23:42」は誤記。実際の開始は 23:40（date で確認）。2 倍の期限は 02:40。

- 判断: mountInShadow（src/obsidian/shadow-mount.ts）は、このリポジトリに作る（common・calendar の src に同じものは無い）。部品の中に :host の基本の見た目と calendar の cssText を入れ、adoptedStyleSheets に載せる。
- 判断: 入力欄のキーは host で stopPropagation（Obsidian のショートカットに渡さない）。
- 判断: CalendarView.render() は contentEl.empty() してから mountInShadow で描き直す。
- 判断: scripts/build-styles.mjs から calendar の dist/styles.css を外した（tokens.css は残す）。
- 確かめ: npm run build の終了コード 0。styles.css に cal-root が 0 件（AC5）。
- 確かめ: E2E calendar-look（新規）4 件（AC1〜4）。3 回の実行で通過（うち全件の実行で 1 回）。
- 確かめ: 探し方を Shadow DOM の中に直した（tests/obs-e2e/helpers/shadow-query.ts の mwq・mwqa。calendar-ops・calendar-menu・views・meeting・capture）。calendar-ops 6 件・views 4 件・meeting 5 件・capture 6 件が通過。
- 残り（AC6 未チェック）: calendar-menu は 11 件通過・2 件失敗。失敗は写す系 2 件（TASK-44・45。Shadow DOM とは無関係の既知）。「通る」は満たせていないので AC6 は未チェック。
- 確かめ: 単体の全件 339 件通過。全件 E2E は 18 spec 通過、既知の失敗（TASK-37〜45）のみ。

## 再開（2026-11-14 01:30）AC#6 の残り
目安 30 分（開始 01:30）。7 か条（governance-001）を守る。
- calendar-menu の 2 件の失敗の原因（他のリポジトリの変更）: calendar の TASK-31 で、空いた時間のメニューの見出しが「… の md を写す」から「11/14 17:00–17:30」（日付と時間）に変わった。1 件目が古い見出しを待って落ち、2 件目は 1 件目で写した文字を貼る試験なので連鎖して落ちた。
- 直し方: 見出しの確かめを、今の見出し（時間を含み、「の md を写す」を含まない）に直す。写す 5 項目そのものは M9 の TASK-27 で消す（この task では残す）。

- 結果: calendar-menu.e2e.ts 13 件通過（npm run test:obs -- --spec tests/obs-e2e/calendar-menu.e2e.ts、終了コード 0）。calendar-ops.e2e.ts は全件の実機 E2E（2026-11-14 01:15）で通過。TASK-44・45 の失敗もこれで解消。
- 判断: 試験を弱めていない（見出しが今の形であることを、含む・含まないの 2 つで確かめる）。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
## したこと
- カレンダーを mountInShadow で Shadow DOM の入れ物に描き、Obsidian・テーマの CSS を入れない（AC1〜5 は前回の実装とレビュー合格のとおり）。
- AC6 の残り: calendar-menu.e2e.ts の見出しの確かめを、calendar の TASK-31 の今の見出し（「<日付> 17:00–17:30」。「の md を写す」は付かない）に直した。

## 確かめ方
- 実機の E2E: calendar-menu.e2e.ts 13/13（終了コード 0）。calendar-ops.e2e.ts は全件の実機 E2E で通過。calendar-look.e2e.ts 通過。

## 基準とテスト
- AC1〜4: calendar-look.e2e.ts。AC5: scripts/build-styles.mjs と styles.css。AC6: calendar-ops.e2e.ts・calendar-menu.e2e.ts。

## 残っていること
- 写す 5 項目と貼るときの字下げは、M9 の TASK-27 で消す（その試験もそこで直す）。
<!-- SECTION:FINAL_SUMMARY:END -->

## レビュー

### レビュー-001（2026-11-13 23:58・M11）

- 判定: 合格（OK になっていない必須 0 件。任意 1 件）
- 見たもの: issue・AC・実装メモ、`src/obsidian/shadow-mount.ts`・`CalendarView.ts`・`scripts/build-styles.mjs`・`tests/obs-e2e/helpers/shadow-query.ts` の差分、`styles.css` の `cal-root` の件数（0）、実機 E2E `calendar-look.e2e.ts`（4 件通過・終了コード 0）。calendar-menu の 2 件の失敗は、TASK-30 のレビュー（Shadow DOM の前・23:30）で同じ 2 件が失敗していたことをログで確かめた。
- まとめ: 説明どおり（iframe なし・`adoptedStyleSheets`・別ウインドウ用の `CSSStyleSheet`・入力欄のキーを外へ渡さない・`unmount` の後に `empty()`・calendar の CSS を `styles.css` から外し `tokens.css` は残す）。AC1〜5 を満たす。探し方の置き換え（`mwq`・`mwqa`）でテストを弱めていない。

#### 001 AC6（calendar-menu の 2 件の失敗）について（任意）

- 問題: AC6 が未チェック。calendar-menu の失敗 2 件は「写す」系（TASK-44・45）。
- 根拠: 同じ 2 件は Shadow DOM の前から失敗していた（TASK-30 のレビューのログ /tmp/ai-rv30-obs.log）。Shadow DOM が原因ではない。
- 直し方の案: 「写す」の廃止（M9）か TASK-44・45 の後に calendar-menu を動かし、通れば `--check-ac 6` する。
- どうなれば OK か: calendar-menu が全件通り、AC6 がチェックされている。
- [x] 反映した（実装 AI）
- [x] OK（レビュー AI）
- 反映: 直し方の案のとおり、AC6 は未チェックのまま。calendar-menu の 2 件（TASK-44・45）が直った後に、calendar-menu を全件動かして `--check-ac 6` する（TASK-44・45 の完了を待つ）。→（2026-11-14 01:35）原因は calendar の TASK-31 の見出しの変更だった。calendar-menu.e2e.ts の見出しの確かめを今の形に直し、13/13 通過。`--check-ac 6` した。TASK-44・45 も Implemented。
- 確認: （2026-11-14 01:50）`calendar-menu.e2e.ts` を実機で動かし 13 件通過（終了コード 0）。見出しの確かめは「17:00–17:30」を含むまま、「の md を写す」を含まない確かめを足した形で、弱めていない。AC6 のチェックも確認。OK。

## コミュニケーション

### 質問-001 TASK-27〜33 の未コミットの変更を、どうコミットしますか？

- 問題: AGENTS.md はコミットを許可し、governance-102 の 13 章は「issue 1 件につき 1 回・ほかの未コミットの変更を含めない」と決めています。作業ツリーには TASK-27〜33（と TASK-37〜45 の試験の直し）の未コミットの変更が、同じファイル（`CalendarView.ts`・`GanttView.ts`・`calendar-menu.e2e.ts`・`gantt.e2e.ts` など）に混ざっていて、issue ごとに切り分けられません（`git add -p` のような対話の操作は使えません）。
- してほしいこと: コミットの仕方を選んでください。
- 背景: 最後のコミットは 273e21b（TASK-26）。`git status --short` で変更 30 件ほど・新しいファイル 10 件ほど。
- 仮定: 答えがあるまでコミットしません（変更は作業ツリーに残したまま、M11・M12 を進めます）。
- 選択肢:
- [ ] A. M11・M12 が合格したあと、マイルストーンごとに 1 回ずつまとめてコミットする（件名に含む TASK の番号を並べる）（推奨: ファイルが混ざっていても履歴が一直線のまま残る）
- [ ] B. 今までの変更をまとめて 1 回コミットし、そのあとは issue ごとに 1 回にする
- [ ] C. コミットはオーナーが行う（AI はしない）

**対応:**
