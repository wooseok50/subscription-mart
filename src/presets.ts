import type { Currency } from './types'

export const QUICK: { name: string; category: string; currency?: Currency }[] = [
  { name: '넷플릭스', category: '영상' },
  { name: '유튜브 프리미엄', category: '영상' },
  { name: '디즈니+', category: '영상' },
  { name: '티빙', category: '영상' },
  { name: '스포티파이', category: '음악' },
  { name: '멜론', category: '음악' },
  { name: 'iCloud+', category: '클라우드' },
  { name: 'ChatGPT', category: '생산성', currency: 'USD' },
  { name: 'Claude', category: '생산성', currency: 'USD' },
  { name: '쿠팡 와우', category: '쇼핑' },
]
