import Receipt from './Receipt'
import { buildSummaryRows } from '../receiptRows'
import type { SharedSummary } from '../share'
import { THEMES } from '../themes'

interface Props {
  summary: SharedSummary
  onStart: () => void
}

export default function SummaryView({ summary, onStart }: Props) {
  const theme = THEMES[summary.theme]
  return (
    <div className="page summary-view">
      <header className="summary-intro no-print">
        <p className="eyebrow"><strong>구독상회</strong><span className="eyebrow-en">SUBSCRIPTION MART</span></p>
        <h1>합계만 담긴<br />영수증이 도착했어요.</h1>
        <p className="lede">구독 이름과 개별 금액은 공유되지 않았어요. 나도 구독을 정리해 보고 싶다면 바로 시작해 보세요.</p>
        <button type="button" className="btn solid" onClick={onStart}>내 영수증 만들기 →</button>
      </header>
      <main className="summary-receipt">
        <Receipt rows={buildSummaryRows(summary, theme)} theme={theme} />
      </main>
      <footer className="foot no-print">합계만 공유한 영수증 · <a href="/privacy">개인정보 처리 안내</a></footer>
    </div>
  )
}
