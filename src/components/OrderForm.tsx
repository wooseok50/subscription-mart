import { useEffect, useRef, useState, type FormEvent } from 'react'
import { parseDate, toDateString } from '../schedule'
import { QUICK } from '../presets'
import { MAX_ITEMS, MAX_PRICE } from '../storage'
import { CATEGORIES, CYCLE_LABEL, type Currency, type Cycle, type Subscription } from '../types'

interface Props {
  editing: Subscription | null
  onSubmit: (item: Subscription) => void
  onToggle: (id: string) => void
  onDelete: (id: string) => void
  onCancel: () => void
  itemCount: number
  today: Date
  /** 잊기 쉬운 구독 목록에서 고른 품목 */
  prefill?: { name: string; category: string } | null
}

export default function OrderForm({ editing, onSubmit, onToggle, onDelete, onCancel, itemCount, today, prefill }: Props) {
  // 편집 대상 변경 시 부모의 key 교체로 초기화됨
  const [name, setName] = useState(editing?.name ?? prefill?.name ?? '')
  const [price, setPrice] = useState(editing ? String(editing.price) : '')
  const [currency, setCurrency] = useState<Currency>(editing?.currency ?? 'KRW')
  const [cycle, setCycle] = useState<Cycle>(editing?.cycle ?? 'monthly')
  const [category, setCategory] = useState(editing?.category ?? prefill?.category ?? '영상')
  const [startDate, setStartDate] = useState(editing?.startDate ?? '')
  const [firstDate, setFirstDate] = useState(editing?.firstDate ?? '')
  const [detailsOpen, setDetailsOpen] = useState(Boolean(editing?.startDate || editing?.firstDate))
  const [error, setError] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const priceRef = useRef<HTMLInputElement>(null)

  // 품목이 채워진 채 열리면 바로 금액 입력으로 이동
  useEffect(() => {
    if (prefill && !editing) priceRef.current?.focus({ preventScroll: true })
  }, [prefill, editing])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    const value = Number(price)
    if (!trimmed) return setError('무엇을 구독 중인지 적어주세요.')
    if (!price || !Number.isFinite(value) || value < 0 || value > MAX_PRICE) return setError('금액은 0부터 10억까지 적어주세요.')
    if (startDate && !parseDate(startDate)) return setError('결제일 형식이 올바르지 않아요.')
    if (firstDate && (!parseDate(firstDate) || parseDate(firstDate)! > today)) return setError('구독 시작일은 오늘이나 이전 날짜로 적어주세요.')
    if (!editing && itemCount >= MAX_ITEMS) return setError('최대 200개까지 담을 수 있어요. 기존 항목을 정리해 주세요.')

    onSubmit({
      id: editing?.id ?? crypto.randomUUID(),
      name: trimmed.slice(0, 50),
      price: value,
      currency,
      cycle,
      category,
      active: editing?.active ?? true,
      startDate: startDate || null,
      firstDate: firstDate || null,
    })
    if (!editing) {
      setName('')
      setPrice('')
      setCurrency('KRW')
      setCycle('monthly')
      setCategory('영상')
      setStartDate('')
      setFirstDate('')
      setDetailsOpen(false)
      nameRef.current?.focus()
    }
    setError('')
  }

  return (
    <form className="order" onSubmit={handleSubmit} noValidate>
      <div className="order-head">
        <span className="order-title">{editing ? '주문 변경서' : '구독 주문서'}</span>
        <span className="order-no">No. {editing ? editing.id.slice(0, 4).toUpperCase() : 'NEW'}</span>
      </div>

      {!editing && (
        <div className="order-quick">
          <span className="hand">자주 찾는 메뉴</span>
          <div className="chips">
            {QUICK.map((q) => (
              <button
                type="button"
                key={q.name}
                className="chip"
                aria-pressed={name === q.name}
                onClick={() => {
                  setName(q.name)
                  setCategory(q.category)
                  setCurrency(q.currency ?? 'KRW')
                  priceRef.current?.focus()
                }}
              >
                {q.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="order-lines">
        <label className="line">
          <span>품목</span>
          <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="예: 넷플릭스" />
        </label>

        <div className="line-pair">
          <label className="line grow">
            <span>금액</span>
            <input
              ref={priceRef}
              type="number"
              inputMode="decimal"
              min="0"
              max={MAX_PRICE}
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="1회 결제 금액"
            />
          </label>
          <label className="line">
            <span>통화</span>
            <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              <option value="KRW">원</option>
              <option value="USD">USD</option>
            </select>
          </label>
        </div>

        <label className="line">
          <span>주기</span>
          <select value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)}>
            {(Object.keys(CYCLE_LABEL) as Cycle[]).map((c) => (
              <option key={c} value={c}>
                {CYCLE_LABEL[c]}
              </option>
            ))}
          </select>
        </label>

        <details className="order-extra" open={detailsOpen} onToggle={(e) => setDetailsOpen(e.currentTarget.open)}>
          <summary>분류 · 결제일 · 시작일 <span>{category} · 결제 {startDate || '미입력'} · 시작 {firstDate || '미입력'}</span></summary>
          <label className="line">
            <span>분류</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="line">
            <span>결제 기준일</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <p className="hint hand">↳ 최근 결제일이나 첫 예정일이에요. 미래 일정과 달력의 기준이에요</p>
          <label className="line">
            <span>구독 시작일</span>
            <input type="date" value={firstDate} max={toDateString(today)} onChange={(e) => setFirstDate(e.target.value)} />
          </label>
          <p className="hint hand">↳ 처음 구독한 날을 알 때만 적어요. 누적 금액은 이 날짜부터 추정해요</p>
        </details>
      </div>

      {error && (
        <p className="order-error" role="alert">
          {error}
        </p>
      )}

      <div className="order-actions">
        {editing ? (
          <>
            <button type="button" className="btn ghost" onClick={onCancel}>
              닫기
            </button>
            <button type="button" className="btn ghost" onClick={() => onToggle(editing.id)}>
              {editing.active ? '계산에서 제외' : '다시 포함'}
            </button>
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                if (confirm(`'${editing.name}' 구독을 영수증에서 지울까요?`)) onDelete(editing.id)
              }}
            >
              삭제
            </button>
            <button type="submit" className="btn solid">
              변경 저장
            </button>
          </>
        ) : (
          <button type="submit" className="btn solid">
            영수증에 추가 →
          </button>
        )}
      </div>
      {editing && <p className="order-action-note">구독 서비스의 실제 결제 상태는 바뀌지 않아요.</p>}
    </form>
  )
}
