# Schedule Coordinator

チーム(5〜10人)の日程調整を効率化するWebアプリケーション。
メールベースの調整作業(毎回約30分)を数クリックに短縮する。

## 背景・課題

| 項目 | 現状 |
|------|------|
| チーム規模 | 5〜10人 |
| 調整手段 | メールの往復 |
| 所要時間 | 毎回約30分 |
| 主な課題 | 空き時間の把握が手動、候補日の提示が煩雑 |

## 技術スタック

| レイヤー | 技術 |
|----------|------|
| フロントエンド | Next.js (App Router) |
| バックエンド / API | Next.js Route Handlers |
| データベース / 認証 | Supabase (PostgreSQL + Auth) |
| カレンダー連携 | Google Calendar API |
| ホスティング | Vercel (想定) |

## 機能一覧

### MVP (v1.0)

| ID | 機能 | 概要 | 優先度 |
|----|------|------|--------|
| F-01 | Google認証 | Supabase Auth経由でGoogleログイン、Calendar APIのOAuthスコープ取得 | 必須 |
| F-02 | カレンダー空き時間取得 | Google Calendar APIのFreeBusy APIで参加者の空き時間を一括取得 | 必須 |
| F-03 | 候補日自動算出 | 全参加者の空き時間を突合し、共通の候補スロットを抽出 | 必須 |
| F-04 | 日程候補テキスト生成 | 候補スロットを整形し、メール・チャットに貼れるテキストを生成 | 必須 |
| F-05 | イベント作成 | 確定した日時でGoogle Calendarにイベントを作成し、参加者に招待を送信 | 必須 |

### 将来検討 (v2.0+)

| ID | 機能 | 概要 |
|----|------|------|
| F-06 | 投票機能 | 候補日に対して参加者が○/△/×で回答 |
| F-07 | Slack通知 | 調整開始・確定時にSlackへ通知 |
| F-08 | 繰り返し予定対応 | 定例会議の再調整を簡易化 |
| F-09 | 外部参加者対応 | Googleアカウントを持たないゲストの参加 |

## データモデル (Supabase)

```
users
├── id: uuid (PK, Supabase Auth)
├── email: text
├── display_name: text
├── google_refresh_token: text (encrypted)
├── created_at: timestamptz
└── updated_at: timestamptz

events
├── id: uuid (PK)
├── organizer_id: uuid (FK → users)
├── title: text
├── duration_minutes: int
├── candidate_range_start: timestamptz
├── candidate_range_end: timestamptz
├── status: text ('draft' | 'polling' | 'confirmed' | 'cancelled')
├── confirmed_start: timestamptz (nullable)
├── created_at: timestamptz
└── updated_at: timestamptz

event_participants
├── id: uuid (PK)
├── event_id: uuid (FK → events)
├── user_id: uuid (FK → users)
├── role: text ('organizer' | 'participant')
└── created_at: timestamptz

candidate_slots
├── id: uuid (PK)
├── event_id: uuid (FK → events)
├── start_at: timestamptz
├── end_at: timestamptz
└── created_at: timestamptz
```

## 画面構成

```
/                  → ランディング / ログイン
/dashboard         → イベント一覧 (主催・参加)
/events/new        → 新規調整作成 (タイトル, 所要時間, 参加者, 候補期間)
/events/[id]       → 調整詳細 (候補スロット表示, テキスト生成, 確定操作)
```

## 主要フロー

```
1. 主催者がGoogleログイン
2. 「新規調整」で参加者・所要時間・候補期間を入力
3. FreeBusy APIで全参加者の空き時間を取得
4. 共通空きスロットを候補として表示
5. 「テキスト生成」ボタンで候補日テキストをクリップボードにコピー (F-04)
6. 調整確定後、Google Calendarにイベント作成
```

## テキスト生成フォーマット例 (F-04)

```
【日程調整】プロジェクト定例

以下の候補からご都合の良い日時をお知らせください。

① 4/15 (火) 10:00〜11:00
② 4/16 (水) 14:00〜15:00
③ 4/17 (木) 13:00〜14:00

ご確認よろしくお願いいたします。
```

## 非機能要件

| 項目 | 要件 |
|------|------|
| レスポンス | 空き時間取得は3秒以内 |
| セキュリティ | OAuthトークンはSupabaseで暗号化保存、RLSで行レベルアクセス制御 |
| 対応ブラウザ | Chrome / Edge / Safari 最新版 |
| 認証 | Google OAuth 2.0 (Supabase Auth) |

## セットアップ

```bash
# リポジトリのクローン
git clone <repository-url>
cd schedule-coordinator

# 依存パッケージのインストール
npm install

# 環境変数の設定
cp .env.example .env.local
# .env.local に以下を設定:
#   NEXT_PUBLIC_SUPABASE_URL=
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=
#   GOOGLE_CLIENT_ID=
#   GOOGLE_CLIENT_SECRET=

# 開発サーバー起動
npm run dev
```

## ライセンス

MIT
