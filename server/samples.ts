import type { Ticket, Decision, Status, HistoryEntry } from '../shared/model.ts'
import { localDay } from '../shared/dates.ts'

/** Fictional example requests. Initial dates are relative to the first launch. */
export function sampleTickets(): Ticket[] {
  const now = new Date()
  const ago = (hours: number) => new Date(now.getTime() - hours * 3600000).toISOString()
  const members = ['佐藤 美咲', '高橋 蓮', '小林 結衣', '鈴木 健太', '中村 遥', '伊藤 翔太']
  function sample(
    id: number,
    company: string,
    title: string,
    notes: string,
    tags: string[],
    amount: number,
    owner: number,
    engineer: number,
    due: number,
    hoursAgo: number,
    status: Status,
    extra?: string | Decision,
    elapsed = 4,
  ): Ticket {
    const requester = members[owner],
      assignee = members[engineer]
    const decision = typeof extra === 'object' ? extra : null
    const createdAt = ago(hoursAgo)
    const updatedAt = ago(hoursAgo - elapsed)
    const history: HistoryEntry[] = [
      { at: createdAt, actor: requester, action: '技術判断を依頼', comment: '' },
    ]
    if (status !== 'pending')
      history.push({
        at: ago(hoursAgo - elapsed / 2),
        actor: assignee,
        action: '検討を開始',
        comment: '',
      })
    if (typeof extra === 'string')
      history.push({
        at: updatedAt,
        actor: assignee,
        kind: 'ask',
        action: '追加情報を依頼',
        comment: extra,
      })
    if (decision)
      history.push({
        at: updatedAt,
        actor: assignee,
        action: `「${{ approved: '対応可', conditional: '条件付き', declined: '対応不可' }[decision.verdict]}」と判断`,
        comment: decision.reasoning,
      })
    return {
      id,
      company,
      title,
      notes,
      tags,
      amount,
      requester,
      assignee,
      due: localDay(due, now),
      repository: '',
      status,
      decision,
      history,
      createdAt,
      updatedAt: history.at(-1)!.at,
      sample: true,
      version: history.length,
    }
  }
  return [
    sample(
      12,
      '株式会社ネクサス',
      'SAMLによるシングルサインオン対応',
      '全社導入にあたり、Microsoft Entra ID でのログインをご希望です。対象は国内3拠点の約500名です。\n\n既存のプランで対応できるか、追加費用や事前に必要な設定があれば、次回の商談までに確認したいです。',
      ['SAML', 'SSO', '認証'],
      12000000,
      0,
      3,
      0,
      3,
      'reviewing',
      undefined,
      2.5,
    ),
    sample(
      11,
      'ブルーリッジ株式会社',
      '監査ログのCSVエクスポート',
      '監査に備えて過去1年分の操作ログを毎月CSVで保存したいとのことです。管理画面からの出力上限と対象項目を確認したいです。',
      ['監査ログ', 'CSV'],
      5400000,
      1,
      4,
      1,
      2,
      'pending',
    ),
    sample(
      10,
      '株式会社モノリス',
      '基幹システムとのAPI連携',
      '受注情報を既存の基幹システムに連携したいそうです。更新の頻度と、既存のAPIで対応できる範囲を確認したいです。',
      ['API', '外部連携'],
      8500000,
      2,
      5,
      2,
      8,
      'needs_info',
      '1時間あたりの最大受注件数と、許容できる反映の遅れを確認してください。',
      5,
    ),
    sample(
      9,
      'カナデ物流株式会社',
      'IPアドレスによるアクセス制限',
      '管理者のログインを本社ネットワークのみに制限したいとのことです。個別の部署単位でポリシーを変更できますか？',
      ['IP制限', 'セキュリティ'],
      3100000,
      0,
      4,
      3,
      6,
      'reviewing',
      undefined,
      1,
    ),
    sample(
      8,
      '合同会社トーチ',
      'Slackへのリアルタイム通知',
      '申請が承認された際にチームのチャンネルに通知したいとのことです。ワークスペースごとに連携できますか？',
      ['Slack', '通知'],
      1800000,
      1,
      3,
      4,
      10,
      'pending',
    ),
    sample(
      7,
      '株式会社オルカ商事',
      'ユーザーの一括登録と権限設定',
      '異動時に管理者が複数名の権限をまとめて変更できるか確認してください。',
      ['権限管理', 'CSV'],
      4300000,
      2,
      5,
      6,
      26,
      'pending',
    ),
    sample(
      6,
      'アオイ製薬株式会社',
      'Microsoft Entra IDを使ったSSO導入',
      'Entra IDを使った全社向けSSOが必要。自動でのユーザー作成は不要。',
      ['SSO', 'SAML', '認証'],
      9600000,
      0,
      3,
      -1,
      32,
      'conditional',
      {
        verdict: 'conditional',
        reasoning:
          '法人プランのSAML連携で対応可能。事前に管理者からIdPメタデータを受け取り、テスト用アカウントで接続確認が必要。',
        reply:
          '法人プランで Microsoft Entra ID とのシングルサインオンをご利用いただけます。接続確認のため、管理者の方にメタデータのご提供とテスト用アカウントのご準備をお願いします。',
        evidence: '',
      },
      3.5,
    ),
    sample(
      5,
      'ループデザイン株式会社',
      'Oktaでのシングルサインオン',
      '既に利用中の法人プランでOktaと連携可能か。',
      ['SSO', 'Okta'],
      3500000,
      1,
      3,
      -3,
      95,
      'approved',
      {
        verdict: 'approved',
        reasoning: '既存の認証設定で対応可能。管理者によるOkta側のアプリ登録が必要。',
        reply: '現在のご契約でOktaを使ったログインが可能です。設定手順をご案内いたします。',
        evidence: '',
      },
      1.5,
    ),
    sample(
      4,
      'サンゴテック株式会社',
      '管理者の操作履歴をCSVで出力',
      '管理者が行った設定操作の記録をまとめて確認したい。',
      ['監査ログ', 'CSV'],
      6100000,
      2,
      4,
      -5,
      128,
      'approved',
      {
        verdict: 'approved',
        reasoning: '管理者の操作履歴に期間指定エクスポートあり。1回の対象期間は90日。',
        reply: '管理画面から90日ずつ期間を指定してCSVでダウンロードできます。',
        evidence: '',
      },
      6,
    ),
    sample(
      3,
      '株式会社フタバ工業',
      'API連携の複数拠点同時更新',
      '各拠点に常時同じデータを配信したい。',
      ['API', '外部連携'],
      4200000,
      0,
      5,
      -7,
      175,
      'declined',
      {
        verdict: 'declined',
        reasoning: '拠点への配信は非同期。完全に同時の更新は保証できない。',
        reply:
          '全拠点での同時更新には対応しておりません。反映までの時間に余裕を持てる場合は、定期連携をご提案できます。',
        evidence: '',
      },
      4.2,
    ),
  ]
}
