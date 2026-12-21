import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import { buildReceipt, formatKRW, formatPrice, type ReceiptMode } from './calc'
import BulkAdd from './components/BulkAdd'
import HeroBoard from './components/HeroBoard'
import InsightPanel from './components/InsightPanel'
import OrderForm from './components/OrderForm'
import PaymentCalendar from './components/PaymentCalendar'
import Receipt, { type Stamp } from './components/Receipt'
import ReceiptControls from './components/ReceiptControls'
import SummaryView from './components/SummaryView'
import { buildRows, buildSummaryRows } from './receiptRows'
import { sampleItems } from './sample'
import { startOfToday, toDateString } from './schedule'
import { canShareLink, copyText, decodeShare, decodeSummary, downloadBlob, shareImage, shareUrl, summaryUrl, type ShareResult, type SharedSummary } from './share'
import { DEFAULT_REFS, loadData, parseData, saveData } from './storage'
import { THEMES } from './themes'
import { CYCLE_LABEL, type AppData, type Subscription, type ThemeId } from './types'
import { applyUiTheme, readUiTheme, type UiTheme } from './uiTheme'
import { wrapStats } from './wrap'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// 공유 시 사용자 제스처 유지를 위한 이미지 모듈 유휴 선로딩
const loadReceiptCanvas = () => import('./render/receiptCanvas')
const loadWrapModal = () => import('./components/WrapCardModal')
const WrapCardModal = lazy(loadWrapModal)

function prefetchOnIdle() {
  const run = () => {
    loadReceiptCanvas().catch(() => {})
    loadWrapModal().catch(() => {})
  }
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 })
  else setTimeout(run, 1500)
}

const NO_CUTS: ReadonlySet<string> = new Set()
type Panel = 'order' | 'receipt' | 'schedule'
type ShareScope = 'details' | 'summary'
const currentTime = () => new Date()

function buildCurrentExportRows(data: AppData, mode: ReceiptMode, cuts: ReadonlySet<string>, summaryOnly: boolean) {
  const receipt = buildReceipt(data.items, data.usdRate, data.refs, startOfToday(), mode, cuts)
  const theme = THEMES[data.theme]
  return summaryOnly
    ? buildSummaryRows({ mode, total: receipt.total, count: receipt.lines.length, theme: data.theme }, theme)
    : buildRows(receipt, theme, { usdRate: data.usdRate, printedAt: currentTime() })
}

const RESULT_TEXT: Record<ShareResult, string> = {
  shared: '공유했어요.',
  downloaded: '이미지를 저장했어요.',
  copied: '링크를 복사했어요. 카톡 대화창에 붙여넣어 보세요.',
  cancelled: '',
  failed: '복사하지 못했어요. 다시 시도해 주세요.',
}

const readShared = () => decodeShare(location.hash)

export default function App() {
  const [data, setData] = useState<AppData>(loadData)
  const [shared, setShared] = useState<AppData | null>(readShared)
  const [sharedSummary, setSharedSummary] = useState<SharedSummary | null>(() => decodeSummary(location.hash))
  const [editingId, setEditingId] = useState<string | null>(null)
  const [printingId, setPrintingId] = useState<string | null>(null)
  const [mode, setMode] = useState<ReceiptMode>('year')
  const [cuts, setCuts] = useState<ReadonlySet<string>>(NO_CUTS)
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const [wrapOpen, setWrapOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<{ key: number; text: string } | null>(null)
  const [rateInput, setRateInput] = useState(String(data.usdRate))
  const [notice, setNotice] = useState('')
  const [prefill, setPrefill] = useState<{ name: string; category: string; nonce: number } | null>(null)
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null)
  const [panel, setPanel] = useState<Panel>('order')
  const [shareScope, setShareScope] = useState<ShareScope>('summary')
  const [storageError, setStorageError] = useState(false)
  const [uiTheme, setUiTheme] = useState<UiTheme>(readUiTheme)
  const fileRef = useRef<HTMLInputElement>(null)
  const flowRef = useRef<HTMLElement>(null)
  const orderRef = useRef<HTMLElement>(null)
  const receiptRef = useRef<HTMLElement>(null)
  const [printedAt, setPrintedAt] = useState(currentTime)
  const dayKey = toDateString(printedAt)
  const today = useMemo(() => new Date(`${dayKey}T00:00:00`), [dayKey])

  useEffect(() => setStorageError(!saveData(data)), [data])
  useEffect(() => applyUiTheme(uiTheme), [uiTheme])
  useEffect(prefetchOnIdle, [])

  useEffect(() => {
    let timer = 0
    const schedule = () => {
      window.clearTimeout(timer)
      const now = new Date()
      timer = window.setTimeout(() => {
        setPrintedAt(currentTime())
        schedule()
      }, 60_100 - (now.getSeconds() * 1000 + now.getMilliseconds()))
    }
    const refresh = () => { setPrintedAt(currentTime()); schedule() }
    const onVisible = () => { if (!document.hidden) refresh() }
    const onPrint = () => { flushSync(() => setPrintedAt(currentTime())) }
    schedule()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refresh)
    window.addEventListener('beforeprint', onPrint)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('beforeprint', onPrint)
    }
  }, [])

  useEffect(() => {
    const onHash = () => {
      setShared(readShared())
      setSharedSummary(decodeSummary(location.hash))
      setMode('year')
      setShareScope('summary')
    }
    const onInstall = (e: Event) => {
      e.preventDefault()
      setInstallEvt(e as BeforeInstallPromptEvent)
    }
    addEventListener('hashchange', onHash)
    addEventListener('beforeinstallprompt', onInstall)
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('beforeinstallprompt', onInstall)
    }
  }, [])

  // 연출용 상태 자동 해제
  useEffect(() => {
    if (!printingId) return
    const t = setTimeout(() => setPrintingId(null), 1200)
    return () => clearTimeout(t)
  }, [printingId])
  useEffect(() => {
    if (!stamp) return
    const t = setTimeout(() => setStamp(null), 1900)
    return () => clearTimeout(t)
  }, [stamp])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  const readOnly = shared !== null
  const viewing = shared ?? data
  const theme = THEMES[viewing.theme]
  const receipt = useMemo(
    () => buildReceipt(viewing.items, viewing.usdRate, viewing.refs, today, mode, readOnly ? NO_CUTS : cuts),
    [viewing, today, mode, readOnly, cuts],
  )
  const rows = useMemo(() => buildRows(receipt, theme, { usdRate: viewing.usdRate, printedAt }), [receipt, theme, viewing.usdRate, printedAt])
  const summaryShare: SharedSummary = { mode, total: receipt.total, count: receipt.lines.length, theme: viewing.theme }
  const summarySharing = !readOnly && shareScope === 'summary' && viewing.items.length > 0
  const currentExportRows = () => buildCurrentExportRows(viewing, mode, readOnly ? NO_CUTS : cuts, summarySharing)
  const editing = data.items.find((s) => s.id === editingId) ?? null
  // 결산 카드는 열 때 한 번만 계산 (재렌더 시 이미지 재생성 방지)
  const wrap = useMemo(() => (wrapOpen ? wrapStats(data.items, data.usdRate, data.refs, today) : null), [wrapOpen, data, today])
  const hasItems = viewing.items.length > 0
  const sampleCount = data.items.filter((item) => item.id.startsWith('sample-')).length
  const shareable = hasItems && (summarySharing || canShareLink(viewing))
  const outgoingUrl = () => summarySharing ? summaryUrl(summaryShare) : shareUrl(viewing)
  const confirmDetails = () => summarySharing || confirm('이 공유에는 구독 이름·금액·결제일·시작일이 포함돼요. 계속할까요?')

  const notify = (text: string) => text && setToast({ key: Date.now(), text })
  const updateItems = (fn: (items: Subscription[]) => Subscription[]) => setData((d) => ({ ...d, items: fn(d.items) }))
  const showPanel = (next: Panel) => {
    setPanel(next)
    const target = matchMedia('(max-width: 880px)').matches
      ? flowRef.current
      : next === 'order' ? orderRef.current : next === 'receipt' ? receiptRef.current : document.querySelector<HTMLElement>('.schedule')
    requestAnimationFrame(() => {
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      document.getElementById(next === 'order' ? 'step1' : next === 'receipt' ? 'step2' : 'step3')?.focus({ preventScroll: true })
    })
  }
  const dropCut = (id: string) =>
    setCuts((c) => {
      if (!c.has(id)) return c
      const next = new Set(c)
      next.delete(id)
      return next
    })

  const upsert = (item: Subscription) => {
    const saved = editingId?.startsWith('sample-') ? { ...item, id: crypto.randomUUID() } : item
    updateItems((items) => (items.some((s) => s.id === item.id) ? items.map((s) => (s.id === item.id ? saved : s)) : [...items, saved]))
    setPrintingId(saved.id)
    setEditingId(null)
    setPrefill(null)
  }

  const addMany = (items: Subscription[]) => {
    updateItems((current) => [...current, ...items])
    notify(`${items.length}개 구독을 한 번에 담았어요. 금액과 주기를 확인해 보세요.`)
  }

  const toggleActive = (id: string) => {
    const target = data.items.find((s) => s.id === id)
    if (!target) return
    updateItems((items) => items.map((s) => (s.id === id ? { ...s, active: !s.active } : s)))
    setStamp({ key: Date.now(), title: target.active ? '계산에서 제외' : '다시 포함', sub: target.name })
    if (target.active) dropCut(id)
    setEditingId(null)
  }

  const remove = (id: string) => {
    const target = data.items.find((s) => s.id === id)
    updateItems((items) => items.filter((s) => s.id !== id))
    if (target) setStamp({ key: Date.now(), title: '목록 삭제', sub: target.name })
    dropCut(id)
    setEditingId(null)
  }

  const toggleCut = (id: string) =>
    setCuts((c) => {
      const next = new Set(c)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const fillSample = () => {
    setData((d) => ({ ...d, items: sampleItems(today) }))
    setPrintingId(null)
    notify('예시로 채웠어요. 금액은 어림값이니 내 구독으로 바꿔 보세요.')
  }

  const clearSamples = () => {
    updateItems((items) => items.filter((item) => !item.id.startsWith('sample-')))
    setEditingId(null)
    setCuts(NO_CUTS)
    notify('예시 항목을 지웠어요. 이제 내 구독을 적어 보세요.')
    showPanel('order')
  }

  const pickForgotten = (name: string, category: string) => {
    setEditingId(null)
    setPrefill({ name, category, nonce: Date.now() })
    showPanel('order')
  }

  const select = (id: string) => {
    setEditingId(id)
    showPanel('order')
  }

  const setTheme = (id: ThemeId) => {
    if (shared) setShared({ ...shared, theme: id })
    else setData((d) => ({ ...d, theme: id }))
  }

  const fileStamp = () => toDateString(currentTime())
  const shareMessage = () =>
    summarySharing
      ? `나의 ${mode === 'life' ? '누적 추정' : '앞으로 1년 예상'} 구독 합계 ${formatKRW(receipt.total)} 🧾\n합계 영수증 보기 → ${outgoingUrl()}`
      : `나의 ${mode === 'life' ? '누적' : '1년치'} 구독 영수증 🧾${shareable ? `\n구독 목록 보기 → ${outgoingUrl()}` : ''}`

  const withBusy = async (fn: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    try {
      await fn()
    } catch {
      notify('이미지를 만들지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const saveImage = () =>
    withBusy(async () => {
      const { renderReceiptPng } = await loadReceiptCanvas()
      downloadBlob(await renderReceiptPng(currentExportRows(), theme), `subscription-receipt-${fileStamp()}.png`)
      notify(RESULT_TEXT.downloaded)
    })

  const shareReceipt = () => {
    if (!confirmDetails()) return
    return withBusy(async () => {
      const { renderReceiptPng } = await loadReceiptCanvas()
      const blob = await renderReceiptPng(currentExportRows(), theme)
      notify(RESULT_TEXT[await shareImage(blob, `subscription-receipt-${fileStamp()}.png`, shareMessage())])
    })
  }

  const exportIcs = async () => {
    try {
      const { buildIcs } = await import('./ics')
      const { text, exported, skipped } = buildIcs(data.items, data.usdRate, today)
      if (exported === 0) return notify('결제일을 적은 구독이 없어요. 주문서에 결제일을 먼저 적어 주세요.')
      downloadBlob(new Blob([text], { type: 'text/calendar;charset=utf-8' }), `subscription-payments-${fileStamp()}.ics`)
      notify(`${exported}개 결제 일정을 내보냈어요. 파일을 열어 캘린더에 추가하세요.${skipped ? ` (결제일 없는 ${skipped}개 제외)` : ''}`)
    } catch {
      notify('캘린더 파일을 만들지 못했어요.')
    }
  }

  const printReceipt = () => {
    flushSync(() => setPrintedAt(currentTime()))
    window.print()
  }

  const copyLink = async () => {
    if (!shareable || !confirmDetails()) return
    notify(RESULT_TEXT[await copyText(outgoingUrl())])
  }

  const leaveShared = () => {
    history.replaceState(null, '', location.pathname + location.search)
    setShared(null)
    setSharedSummary(null)
    setMode('year')
    setShareScope('summary')
  }

  const importShared = () => {
    if (!shared) return
    if (data.items.length > 0 && !confirm('내 영수증을 이 목록으로 바꿀까요? 지금 목록은 사라져요.')) return
    setData((d) => ({ ...d, items: shared.items.map((s) => ({ ...s, id: crypto.randomUUID() })), usdRate: shared.usdRate, theme: shared.theme }))
    setRateInput(String(shared.usdRate))
    leaveShared()
    notify('목록을 가져왔어요. 내 상황에 맞게 고쳐 보세요.')
  }

  const applyRate = (value: string) => {
    setRateInput(value)
    const n = Number(value)
    if (Number.isFinite(n) && n > 0 && n < 100_000) setData((d) => ({ ...d, usdRate: n }))
  }

  const applyRefPrice = (id: string, value: string) => {
    const n = Number(value)
    if (!Number.isFinite(n) || n <= 0) return
    setData((d) => ({ ...d, refs: d.refs.map((r) => (r.id === id ? { ...r, price: n } : r)) }))
  }

  const exportJson = () => {
    downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `subscription-receipt-${fileStamp()}.json`)
    notify('백업 파일을 저장했어요. 다른 기기에서 불러올 수 있어요.')
  }

  const importJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    // 비정상적으로 큰 파일 차단
    if (file.size > 1_000_000) return setNotice('파일이 너무 커요. (최대 1MB)')
    try {
      const parsed = parseData(JSON.parse(await file.text()))
      if (!parsed) return setNotice('올바른 백업 파일이 아니에요.')
      if (data.items.length > 0 && !confirm('지금 영수증을 백업 파일 내용으로 바꿀까요?')) return
      setData(parsed)
      setRateInput(String(parsed.usdRate))
      setEditingId(null)
      setCuts(NO_CUTS)
      setNotice(`${parsed.items.length}개 구독을 불러왔어요.`)
    } catch {
      setNotice('파일을 읽지 못했어요.')
    }
  }

  const clearAll = () => {
    if (!confirm('영수증을 통째로 버릴까요? 되돌릴 수 없어요.')) return
    setData((d) => ({ ...d, items: [] }))
    setEditingId(null)
    setCuts(NO_CUTS)
  }

  const install = async () => {
    if (!installEvt) return
    await installEvt.prompt()
    const { outcome } = await installEvt.userChoice
    setInstallEvt(null)
    if (outcome === 'accepted') notify('홈 화면에 설치했어요.')
  }
  const standalone = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches

  if (sharedSummary) return <SummaryView summary={sharedSummary} onStart={leaveShared} />

  return (
    <div className="page">
      <header className="hero app-hero no-print">
        <div className="hero-copy">
          <p className="eyebrow"><span aria-hidden="true">🧾</span><strong>구독상회</strong><span className="eyebrow-en">SUBSCRIPTION MART</span></p>
          {readOnly ? (
            <>
              <h1>
                누군가 보낸 <em>구독 영수증</em>이
                <br />
                도착했어요.
              </h1>
              <p className="lede">친구가 보낸 구독 목록을 영수증으로 살펴보세요. 내 구독도 한 장으로 정리할 수 있어요.</p>
              <div className="btn-row hero-cta">
                <button type="button" className="btn solid" onClick={leaveShared}>
                  나도 뽑아보기 →
                </button>
                <button type="button" className="btn ghost" onClick={importShared}>
                  이 목록으로 시작하기
                </button>
              </div>
              <p className="muted small hero-note">링크에 담긴 목록만 보여줘요. 내 브라우저에 저장되지 않아요.</p>
            </>
          ) : (
            <>
              <h1>
                매달 조금씩,
                <br />
                1년이면 <em>영수증 한 장.</em>
              </h1>
              <p className="lede"><span className="lede-sentence">흩어진 구독료를 모으면, 내 지출이 한 장에 보여요.</span><span className="lede-sentence">쓰는 서비스를 적고 앞으로 <span className="no-wrap">1년치</span> 영수증을 뽑아보세요.</span></p>
              <div className="btn-row hero-cta">
                <button type="button" className="btn solid" onClick={() => showPanel('order')}>구독 입력하기 →</button>
                {hasItems && <button type="button" className="btn ghost" onClick={() => showPanel('receipt')}>영수증 보기</button>}
              </div>
              <p className="hero-flow small">구독 입력 · 1년 합계 확인 · 필요한 만큼만 공유</p>
            </>
          )}
        </div>
        <HeroBoard
          items={viewing.items}
          usdRate={viewing.usdRate}
          refs={viewing.refs}
          today={today}
          readOnly={readOnly}
        />
      </header>

      {storageError && (
        <div className="storage-alert no-print" role="alert">
          <span>이 브라우저에 저장하지 못했어요. 창을 닫기 전에 백업 파일을 받아주세요.</span>
          {data.items.length > 0 && <button type="button" className="btn ghost" onClick={exportJson}>백업 파일 저장</button>}
        </div>
      )}

      {!readOnly && sampleCount > 0 && (
        <div className="sample-banner no-print" role="status">
          <div>
            <strong>지금은 예시 구독 {sampleCount}개를 보고 있어요.</strong>
            <span>금액은 실제 요금이 아니에요. 내 영수증을 만들기 전에 예시를 비워 주세요.</span>
          </div>
          <button type="button" className="btn ghost" onClick={clearSamples}>예시 항목 지우기</button>
        </div>
      )}

      {!readOnly && (
        <nav className="flow-nav no-print" ref={flowRef} aria-label="구독상회 화면">
          {([
            ['order', '01', '구독 입력'],
            ['receipt', '02', '영수증'],
            ['schedule', '03', '결제 일정'],
          ] as const).map(([id, number, label]) => (
            <button key={id} type="button" className={panel === id ? 'active' : ''} aria-current={panel === id ? 'page' : undefined} aria-controls={`view-${id}`} onClick={() => showPanel(id)}>
              <small>{number}</small>{label}
            </button>
          ))}
        </nav>
      )}

      <main className="counter">
        {readOnly ? (
          <section className="col-order no-print" aria-labelledby="step-shared">
            <h2 id="step-shared" className="step">
              <span>✉</span> 받은 영수증 살펴보기
              <small>어떤 구독에 많이 쓰는지 한눈에 봐요</small>
            </h2>
            <InsightPanel items={viewing.items} usdRate={viewing.usdRate} refs={viewing.refs} today={today} />
          </section>
        ) : (
          <section id="view-order" className={`col-order no-print mobile-panel${panel === 'order' ? ' is-active' : ''}`} ref={orderRef} aria-labelledby="step1">
            <h2 id="step1" className="step" tabIndex={-1}>
              <span>01</span> 주문서 작성
              <small>지금 쓰는 구독을 하나씩 적어요. 영수증 품목을 누르면 여기서 고칠 수 있어요</small>
            </h2>
            {data.items.length === 0 && (
              <div className="demo-prompt">
                <span>어떤 모습인지 먼저 보고 싶나요?</span>
                <button type="button" className="btn small ghost" onClick={fillSample}>예시 구독 넣어보기</button>
              </div>
            )}
            <BulkAdd itemCount={data.items.length} existingNames={new Set(data.items.map((item) => item.name))} onAdd={addMany} />
            <OrderForm
              key={editingId ?? `new-${prefill?.nonce ?? 0}`}
              editing={editing}
              prefill={prefill}
              onSubmit={upsert}
              onToggle={toggleActive}
              onDelete={remove}
              onCancel={() => setEditingId(null)}
              itemCount={data.items.length}
              today={today}
            />
            {data.items.length > 0 && (
              <div className="order-next">
                <span><strong>{data.items.length}개</strong> 담겼어요. 영수증에서 1년 합계를 확인해 보세요.</span>
                <button type="button" className="btn ghost" onClick={() => showPanel('receipt')}>영수증 보기 →</button>
              </div>
            )}
            {data.items.length >= 3 && (
              <div className="backup-nudge">
                <div><strong>내 구독, 백업해 두세요</strong><span>기록은 이 브라우저에만 있어요. 기기를 바꿀 때 백업 파일로 옮길 수 있어요.</span></div>
                <button type="button" className="btn ghost" onClick={exportJson}>백업 파일 저장</button>
              </div>
            )}
            {data.items.length > 0 && (
              <section className="order-items" aria-label="담은 구독 목록">
                <h3>담은 구독 <span>{data.items.length}개</span></h3>
                <ul>
                  {data.items.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <small>{CYCLE_LABEL[item.cycle]} {formatPrice(item)}{item.active ? '' : ' · 계산에서 제외'}</small>
                      </div>
                      <button type="button" className="btn small ghost" onClick={() => select(item.id)} aria-label={`${item.name} 수정`}>수정</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <InsightPanel items={data.items} usdRate={data.usdRate} refs={data.refs} today={today} onPick={pickForgotten} />
          </section>
        )}

        <section id="view-receipt" className={readOnly ? 'col-receipt' : `col-receipt mobile-panel${panel === 'receipt' ? ' is-active' : ''}`} ref={receiptRef} aria-labelledby="step2">
          <h2 id="step2" className="step no-print" tabIndex={-1}>
            <span>02</span> {mode === 'life' ? '누적 영수증' : '1년치 영수증'}
            <small>{mode === 'life' ? '입력한 구독 시작일부터 현재 가격으로 추정해요' : '결제일이 없으면 주기별 예상 횟수로 계산해요'}</small>
          </h2>
          <ReceiptControls
            theme={viewing.theme}
            mode={mode}
            cutCount={cuts.size}
            onTheme={setTheme}
            onMode={setMode}
            onClearCuts={readOnly ? undefined : () => setCuts(NO_CUTS)}
          />
          {!readOnly && hasItems && (
            <div className="share-scope no-print" aria-label="공유 범위">
              <span>공유할 내용</span>
              <div>
                <button type="button" aria-pressed={shareScope === 'details'} className={shareScope === 'details' ? 'active' : ''} onClick={() => setShareScope('details')}>구독 목록 포함</button>
                <button type="button" aria-pressed={shareScope === 'summary'} className={shareScope === 'summary' ? 'active' : ''} onClick={() => setShareScope('summary')}>합계만</button>
              </div>
            </div>
          )}
          <div className="receipt-wrap">
            <div className={`printer no-print${printingId ? ' busy' : ''}`} aria-hidden="true">
              <span className="led" />
              <span className="slot" />
            </div>
            <Receipt
              rows={rows}
              theme={theme}
              editingId={editingId}
              printingId={printingId}
              stamp={stamp}
              onSelect={readOnly ? undefined : select}
              onCut={readOnly || mode !== 'year' ? undefined : toggleCut}
            />
          </div>

          <div className="share-bar no-print">
            <button type="button" className="btn stamp" onClick={shareReceipt} disabled={!hasItems || busy}>
              공유하기
            </button>
            <button type="button" className="btn ghost" onClick={saveImage} disabled={!hasItems || busy}>
              이미지 저장
            </button>
            <button type="button" className="btn ghost" onClick={copyLink} disabled={!shareable}>
              링크 복사
            </button>
            {!readOnly && (
              <button type="button" className="btn ghost" onClick={() => setWrapOpen(true)} disabled={!hasItems || summarySharing}>
                결산 카드
              </button>
            )}
            <button type="button" className="btn ghost" onClick={printReceipt} disabled={!hasItems}>
              인쇄 · PDF
            </button>
          </div>
          {!readOnly && hasItems && (
            <p className="share-note muted no-print">
              {summarySharing
                ? '화면에는 전체 영수증이 보이지만, 공유 링크와 저장·공유 이미지는 합계만 담겨요. 결산 카드는 목록 포함 모드에서 이용할 수 있어요.'
                : shareable
                  ? '공유 링크에는 구독 이름·금액·결제일·시작일이 담겨요. 링크를 가진 사람은 누구나 볼 수 있어요.'
                  : '항목이 많아 공유 링크를 만들 수 없어요. 이미지 저장이나 인쇄를 이용해 주세요.'}
            </p>
          )}
        </section>
      </main>

      {!readOnly && (
        <section id="view-schedule" className={`schedule no-print mobile-panel${panel === 'schedule' ? ' is-active' : ''}`} aria-labelledby="step3">
          <h2 id="step3" className="step" tabIndex={-1}>
            <span>03</span> 결제 일정표
            <small>언제 얼마가 빠져나가는지 달력으로 확인해요</small>
          </h2>
          <PaymentCalendar items={data.items} usdRate={data.usdRate} today={today} onSelect={select} onExport={exportIcs} />
        </section>
      )}

      {!readOnly && (
        <details className="drawer no-print">
          <summary>
            <span className="step">
              <span>04</span> 계산대 서랍 <small>환율 · 환산 기준 · 백업 · 앱 설치</small>
            </span>
          </summary>
          <div className="drawer-body">
            <div className="drawer-group">
              <h3>화면 색상</h3>
              <div className="appearance-choice" aria-label="화면 색상 선택">
                <button type="button" className="btn small ghost" aria-pressed={uiTheme === 'light'} onClick={() => setUiTheme('light')}>밝게 보기</button>
                <button type="button" className="btn small ghost" aria-pressed={uiTheme === 'dark'} onClick={() => setUiTheme('dark')}>어둡게 보기</button>
              </div>
            </div>
            <div className="drawer-group">
              <h3>환율</h3>
              <label className="field">
                1 USD =
                <input type="number" inputMode="decimal" min="1" step="any" value={rateInput} onChange={(e) => applyRate(e.target.value)} />원
              </label>
              <p className="muted small">달러 구독은 이 환율로 계산해요. 카드사 청구액과는 다를 수 있어요.</p>
            </div>

            <div className="drawer-group">
              <h3>'이 돈이면' 기준가</h3>
              {/* 기본값 복원 시 비제어 입력 초기화용 key */}
              <ul className="ref-list" key={data.refs.map((r) => r.price).join()}>
                {data.refs.map((r) => (
                  <li key={r.id}>
                    <span>
                      {r.emoji} {r.label}
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      defaultValue={r.price}
                      onBlur={(e) => applyRefPrice(r.id, e.target.value)}
                      aria-label={`${r.label} 기준가`}
                    />
                    <span className="muted">원</span>
                  </li>
                ))}
              </ul>
              <p className="muted small">예시 가격이에요. 내 기준에 맞게 바꿔 보세요.</p>
              <button type="button" className="btn small ghost" onClick={() => setData((d) => ({ ...d, refs: DEFAULT_REFS }))}>
                기본값으로
              </button>
            </div>

            <div className="drawer-group">
              <h3>백업</h3>
              <p className="muted small">데이터는 이 브라우저에만 저장돼요. 다른 기기로 옮길 땐 백업 파일을 쓰세요.</p>
              <div className="btn-row">
                <button type="button" className="btn small ghost" onClick={exportJson} disabled={data.items.length === 0}>
                  내보내기
                </button>
                <button type="button" className="btn small ghost" onClick={() => fileRef.current?.click()}>
                  불러오기
                </button>
                <button type="button" className="btn small ghost danger" onClick={clearAll} disabled={data.items.length === 0}>
                  전체 삭제
                </button>
              </div>
              <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importJson} />
              {notice && (
                <p className="notice" role="status">
                  {notice}
                </p>
              )}
            </div>

            <div className="drawer-group">
              <h3>앱으로 설치</h3>
              {standalone ? (
                <p className="muted small">이미 앱으로 실행 중이에요.</p>
              ) : installEvt ? (
                <>
                  <p className="muted small">홈 화면에 두고 앱처럼 열 수 있어요. 오프라인에서도 열려요.</p>
                  <button type="button" className="btn small ghost" onClick={install}>
                    홈 화면에 설치
                  </button>
                </>
              ) : (
                <p className="muted small">
                  iPhone은 Safari 공유 버튼 → ‘홈 화면에 추가’, Android는 브라우저 메뉴 → ‘앱 설치’로 설치할 수 있어요.
                </p>
              )}
            </div>
          </div>
        </details>
      )}

      <footer className="foot no-print">
        구독상회는 실제 가게가 아니에요 · 구독 내역은 내 브라우저에만 저장돼요
        <br />
        <a href="/privacy">개인정보 처리방침</a> · <a href="mailto:woosuck6008@gmail.com">문의</a>
      </footer>

      {wrap && (
        <Suspense fallback={null}>
          <WrapCardModal
            stats={wrap}
            shareText={`나의 구독 결산 🧾${canShareLink(data) ? ` ${shareUrl(data)}` : ''}`}
            onBeforeShare={confirmDetails}
            onClose={() => setWrapOpen(false)}
            onResult={(r) => notify(RESULT_TEXT[r])}
          />
        </Suspense>
      )}

      {toast && (
        <div key={toast.key} className="toast no-print" role="status">
          {toast.text}
        </div>
      )}
    </div>
  )
}
