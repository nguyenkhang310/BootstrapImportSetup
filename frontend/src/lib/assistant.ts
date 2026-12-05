import type { CategorySlug, GradeCode, Order, Product } from '../api/types'
import { FREE_SHIPPING_FROM, SHIPPING_FEE, formatVnd } from './pricing'

export interface AssistantReply {
  text: string
  products?: Product[]
  orders?: Order[]
  stats?: { label: string; value: string }[]
  link?: { label: string; to: string }
  suggestions?: string[]
}

/** Lowercase and strip Vietnamese diacritics so "điện thoại" matches "dien thoai". */
export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
}

const CATEGORY_WORDS: [CategorySlug, RegExp][] = [
  ['laptop', /\b(laptop|may tinh xach tay|notebook|macbook|thinkpad|xps)\b/],
  ['dien-thoai', /\b(dien thoai|phone|smartphone|dt|iphone|pixel|fairphone)\b/],
  ['may-tinh-bang', /\b(may tinh bang|tablet|ipad|tab)\b/],
  ['phu-kien', /\b(phu kien|sac|cu sac|tai nghe|airpods|charger)\b/],
]

const GRADE_WORDS: [GradeCode, RegExp][] = [
  ['A', /\b(nhu moi|like new|grade a|loai a|dep nhat)\b/],
  ['B', /\b(tray nhe|grade b|loai b)\b/],
  ['C', /\b(tray ro|grade c|loai c)\b/],
  ['Parts', /\b(linh kien|parts|xac|hong)\b/],
]

const BRAND_WORDS = ['macbook', 'thinkpad', 'dell', 'iphone', 'pixel', 'fairphone', 'ipad', 'galaxy', 'samsung', 'airpods', 'lenovo', 'google']

/** "10tr", "10 trieu", "500k", "1.5 trieu", "9000000" → VND */
function parseMoney(num: string, unit = ''): number {
  const n = Number(num.replace(',', '.'))
  if (/^(tr|trieu|m|cu)/.test(unit)) return Math.round(n * 1_000_000)
  if (/^(k|nghin|ngan)/.test(unit)) return Math.round(n * 1_000)
  return n < 1000 ? Math.round(n * 1_000_000) : Math.round(n)
}

export function answer(input: string, products: Product[]): AssistantReply {
  const q = fold(input).trim()
  if (!q) return { text: 'Bạn cần tìm máy gì?' }

  if (/^(hi|hello|chao|xin chao|alo|hey)\b/.test(q) && q.split(' ').length <= 3) {
    return {
      text: 'Chào bạn. Mình tìm máy theo loại, tầm giá, tình trạng hoặc pin. Ví dụ: "iPhone dưới 15 triệu".',
      suggestions: ['Laptop dưới 10 triệu', 'Điện thoại pin trên 85%', 'Máy như mới'],
    }
  }
  if (/(ship|giao hang|van chuyen|phi giao)/.test(q)) {
    return { text: `Miễn phí giao cho đơn từ ${formatVnd(FREE_SHIPPING_FROM)}. Dưới mức này phí ${formatVnd(SHIPPING_FEE)}.` }
  }
  if (/(tra cuu|don hang|kiem tra don|don cua toi)/.test(q)) {
    return { text: 'Bạn tra đơn bằng số điện thoại đã đặt hàng.', link: { label: 'Tra cứu đơn hàng', to: '/tra-cuu-don-hang' } }
  }
  if (/(thanh toan|tra truoc|chuyen khoan)/.test(q)) {
    return { text: 'Đặt hàng không cần thanh toán trước.' }
  }
  if (/(grade|tinh trang la gi|phan loai)/.test(q) && !/(laptop|dien thoai|ipad|iphone)/.test(q)) {
    return {
      text: 'Shop chia 4 mức: Như mới, Trầy nhẹ, Trầy rõ và Lấy linh kiện.',
      suggestions: ['Máy như mới', 'Máy trầy nhẹ'],
    }
  }

  const category = CATEGORY_WORDS.find(([, re]) => re.test(q))?.[0]
  const grade = GRADE_WORDS.find(([, re]) => re.test(q))?.[0]
  const brands = BRAND_WORDS.filter((b) => q.includes(b))

  let maxPrice: number | undefined
  let minPrice: number | undefined
  const under = q.match(/(duoi|toi da|khong qua|max|<|re hon)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|cu|k|nghin|ngan)?/)
  const over = q.match(/(tren|tu|hon|min|>)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|cu|k|nghin|ngan)\b/)
  if (under) maxPrice = parseMoney(under[2], under[3])
  if (over && !/pin\s*(tren|tu|hon)/.test(q)) minPrice = parseMoney(over[2], over[3])
  const around = !under && !over && q.match(/(\d+(?:[.,]\d+)?)\s*(tr|trieu|cu)\b/)
  if (around) {
    const v = parseMoney(around[1], around[2])
    minPrice = v * 0.8
    maxPrice = v * 1.2
  }

  const battery = q.match(/pin\s*(?:tren|tu|hon|>=?|it nhat)?\s*(\d{2,3})/)
  const minBattery = battery ? Number(battery[1]) : /(pin trau|pin tot|pin khoe|pin cao)/.test(q) ? 85 : undefined
  const cheapest = /(re nhat|gia re|re)/.test(q)
  const priciest = /(dat nhat|cao cap|xin nhat)/.test(q)

  const hasCriteria = category || grade || brands.length || maxPrice || minPrice || minBattery || cheapest || priciest
  if (!hasCriteria) {
    const byName = products.filter((p) => fold(p.name).split(' ').some((w) => w.length > 2 && q.includes(w)))
    if (byName.length) return { text: `Có ${byName.length} máy khớp:`, products: byName.slice(0, 4) }
    return {
      text: 'Mình chưa hiểu ý bạn. Bạn thử nói loại máy, tầm giá hoặc mức pin nhé.',
      suggestions: ['Laptop dưới 10 triệu', 'iPhone', 'Phụ kiện'],
    }
  }

  let list = products.filter(
    (p) =>
      (!category || p.category === category) &&
      (!grade || p.grade === grade) &&
      (!brands.length || brands.some((b) => fold(p.name).includes(b))) &&
      (maxPrice === undefined || p.price <= maxPrice) &&
      (minPrice === undefined || p.price >= minPrice) &&
      (minBattery === undefined || (p.battery ?? -1) >= minBattery),
  )
  if (cheapest) list = [...list].sort((a, b) => a.price - b.price)
  else if (priciest) list = [...list].sort((a, b) => b.price - a.price)
  else if (minBattery) list = [...list].sort((a, b) => (b.battery ?? 0) - (a.battery ?? 0))

  const inStock = list.filter((p) => p.stock > 0)
  const soldOut = list.length - inStock.length
  const shown = (inStock.length ? inStock : list).slice(0, cheapest || priciest ? 1 : 4)

  if (list.length === 0) {
    return {
      text: 'Hiện chưa có máy nào khớp. Bạn nới tầm giá hoặc bỏ bớt điều kiện thử xem.',
      suggestions: category ? [`Tất cả ${category === 'dien-thoai' ? 'điện thoại' : category === 'may-tinh-bang' ? 'máy tính bảng' : category === 'phu-kien' ? 'phụ kiện' : 'laptop'}`] : ['Xem máy rẻ nhất'],
    }
  }
  if (inStock.length === 0) {
    return { text: `Máy phù hợp đang hết hàng:`, products: shown }
  }
  const extra = soldOut ? ` (${soldOut} máy khác đang hết hàng)` : ''
  const text = cheapest ? 'Máy rẻ nhất còn hàng:' : priciest ? 'Máy giá cao nhất còn hàng:' : `Có ${inStock.length} máy còn hàng${extra}:`
  return { text, products: shown }
}
