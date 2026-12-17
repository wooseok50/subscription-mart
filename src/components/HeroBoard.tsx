import { useMemo } from 'react'
import { buildReceipt, formatKRW } from '../calc'
import type { RefItem, Subscription } from '../types'

interface Props {
  items: Subscription[]
  usdRate: number
  refs: RefItem[]
  today: Date
  readOnly?: boolean
}

const DEMO = [
  { id: 'video', name: '영상 스트리밍', amount: 162_000 },
  { id: 'music', name: '음악 스트리밍', amount: 130_800 },
  { id: 'cloud', name: '클라우드', amount: 39_600 },
]

export default function HeroBoard({ items, usdRate, refs, today, readOnly }: Props) {
  const receipt = useMemo(() => items.length ? buildReceipt(items, usdRate, refs, today) : null, [items, usdRate, refs, today])
  const demo = items.length === 0
  const lines = demo ? DEMO : receipt!.lines.slice(0, 3).map((line) => ({ id: line.item.id, name: line.item.name, amount: line.amount }))
  const more = receipt ? Math.max(0, receipt.lines.length - lines.length) : 0

  return (
    <aside className="hero-stage" aria-label={demo ? '저장되지 않는 예시 영수증' : '내 1년치 영수증 미리보기'}>
      <div className="hero-orbit" aria-hidden="true">₩</div>
      <article className="hero-ticket">
        <div className="hero-ticket-top">
          <span>구독상회</span>
          <small>SUBSCRIPTION MART</small>
        </div>
        <div className="hero-ticket-meta">
          <strong>{demo ? '예시 미리보기' : readOnly ? '받은 영수증' : '내 영수증 미리보기'}</strong>
          <span>앞으로 1년</span>
        </div>
        <ul className="hero-ticket-lines">
          {lines.length ? lines.map((line) => (
            <li key={line.id}><span>{line.name}</span><b>{formatKRW(line.amount)}</b></li>
          )) : <li><span>계산에 포함된 구독이 없어요</span></li>}
          {more > 0 && <li className="hero-ticket-more"><span>그 외 {more}개 구독</span></li>}
        </ul>
        <div className="hero-ticket-total"><span>1년 합계</span><strong>{formatKRW(demo ? 332_400 : receipt!.total)}</strong></div>
        <p>{demo ? '이 금액은 예시이며 저장되지 않아요' : '내가 입력한 구독으로 계산했어요'}</p>
        <div className="hero-ticket-bars" aria-hidden="true" />
      </article>
    </aside>
  )
}
