import { useRef, useState, type FormEvent } from 'react'
import { QUICK } from '../presets'
import { MAX_ITEMS, MAX_PRICE } from '../storage'
import type { Subscription } from '../types'

interface Props {
  itemCount: number
  existingNames: Set<string>
  onAdd: (items: Subscription[]) => void
}

export default function BulkAdd({ itemCount, existingNames, onAdd }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const chosen = QUICK.filter((q) => selected.has(q.name) && !existingNames.has(q.name))

  const toggle = (name: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
    setError('')
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (chosen.length === 0) return
    if (itemCount + chosen.length > MAX_ITEMS) return setError('최대 200개까지 담을 수 있어요.')
    const invalid = chosen.find((q) => {
      const price = Number(prices[q.name])
      return !prices[q.name] || !Number.isFinite(price) || price < 0 || price > MAX_PRICE
    })
    if (invalid) return setError(`${invalid.name}의 1회 결제 금액을 0부터 10억 사이로 적어주세요.`)
    onAdd(chosen.map((q) => ({
      id: crypto.randomUUID(),
      name: q.name,
      price: Number(prices[q.name]),
      currency: q.currency ?? 'KRW',
      cycle: 'monthly',
      category: q.category,
      active: true,
      startDate: null,
      firstDate: null,
    })))
    setSelected(new Set())
    setPrices({})
    setError('')
    if (detailsRef.current) detailsRef.current.open = false
  }

  return (
    <details className="bulk-add" ref={detailsRef}>
      <summary>
        <strong>여러 개 빠르게 담기</strong>
        <span>서비스를 고르고 금액만 적으면 한 번에 추가돼요</span>
      </summary>
      <form onSubmit={submit} noValidate>
        <div className="bulk-grid">
          {QUICK.map((q) => {
            const already = existingNames.has(q.name)
            const checked = selected.has(q.name)
            return (
              <div className={`bulk-item${checked ? ' selected' : ''}`} key={q.name}>
                <label className="bulk-choice">
                  <input type="checkbox" checked={checked} disabled={already} onChange={() => toggle(q.name)} />
                  <span>{q.name}</span>
                  <small>{already ? '담김' : q.currency === 'USD' ? 'USD · 매월' : '원 · 매월'}</small>
                </label>
                {checked && (
                  <label className="bulk-price">
                    1회 금액
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max={MAX_PRICE}
                      step="any"
                      value={prices[q.name] ?? ''}
                      onChange={(event) => setPrices((current) => ({ ...current, [q.name]: event.target.value }))}
                      placeholder={q.currency === 'USD' ? '달러' : '원'}
                    />
                  </label>
                )}
              </div>
            )
          })}
        </div>
        <p className="muted small">가격은 자동으로 채우지 않아요. 실제 청구 금액을 적어주세요. 주기와 날짜는 추가한 뒤 수정할 수 있어요.</p>
        {error && <p className="bulk-error" role="alert">{error}</p>}
        <button type="submit" className="btn solid" disabled={chosen.length === 0}>{chosen.length}개 영수증에 담기</button>
      </form>
    </details>
  )
}
