import type { Order, Product } from '../api/types'
import { fold, type AssistantReply } from './assistant'
import { LOW_STOCK, STATUS_LABEL } from './catalog'
import { formatVnd } from './pricing'

const HELP = ['Đơn chờ xử lý', 'Doanh thu', 'Sắp hết hàng', 'Bán chạy nhất']

/** Answers the shop owner's questions from the current products and orders. */
export function adminAnswer(input: string, products: Product[], orders: Order[]): AssistantReply {
  const raw = input.trim()
  const q = fold(raw)
  if (!q) return { text: 'Bạn cần xem gì?', suggestions: HELP }

  const active = orders.filter((o) => o.status !== 'Cancelled')
  const revenue = active.reduce((s, o) => s + o.total, 0)

  if (/^(hi|hello|chao|xin chao|alo|help|giup)\b/.test(q)) {
    return { text: 'Chào bạn. Mình xem nhanh đơn hàng, doanh thu và tồn kho giúp bạn.', suggestions: HELP }
  }

  const code = raw.match(/TO[\w-]+/i)?.[0]
  if (code) {
    const found = orders.filter((o) => o.code.toLowerCase() === code.toLowerCase())
    return found.length
      ? { text: `Đơn ${found[0].code} của ${found[0].customer.name}, trạng thái ${STATUS_LABEL[found[0].status]}.`, orders: found }
      : { text: `Không có đơn ${code}.` }
  }
  const phone = raw.match(/\b0\d{9}\b/)?.[0]
  if (phone) {
    const found = orders.filter((o) => o.customer.phone === phone)
    return found.length ? { text: `Số ${phone} có ${found.length} đơn:`, orders: found.slice(0, 4) } : { text: `Chưa có đơn nào từ số ${phone}.` }
  }

  if (/(doanh thu|doanh so|tien|thu nhap|bao cao|tong quan)/.test(q)) {
    const units = active.reduce((s, o) => s + o.lines.reduce((n, l) => n + l.quantity, 0), 0)
    return {
      text: active.length ? 'Số liệu hiện tại, không tính đơn đã hủy:' : 'Chưa có doanh thu vì chưa có đơn nào.',
      stats: [
        { label: 'Doanh thu', value: formatVnd(revenue) },
        { label: 'Đơn hàng', value: String(orders.length) },
        { label: 'Máy đã bán', value: String(units) },
      ],
      link: { label: 'Mở tổng quan', to: '/admin' },
    }
  }

  if (/(cho xu ly|don moi|can xu ly|chua giao|pending)/.test(q)) {
    const list = orders.filter((o) => o.status === 'New')
    return list.length
      ? { text: `Có ${list.length} đơn đang chờ xử lý:`, orders: list.slice(0, 4), link: { label: 'Xem tất cả', to: '/admin/don-hang?tab=New' } }
      : { text: 'Không có đơn nào chờ xử lý.' }
  }
  if (/(dang giao|van chuyen)/.test(q)) {
    const list = orders.filter((o) => o.status === 'Shipping')
    return list.length
      ? { text: `${list.length} đơn đang giao:`, orders: list.slice(0, 4), link: { label: 'Xem tất cả', to: '/admin/don-hang?tab=Shipping' } }
      : { text: 'Không có đơn nào đang giao.' }
  }
  if (/(huy|da huy)/.test(q) && /don/.test(q)) {
    const list = orders.filter((o) => o.status === 'Cancelled')
    return list.length ? { text: `${list.length} đơn đã hủy:`, orders: list.slice(0, 4) } : { text: 'Chưa có đơn nào bị hủy.' }
  }

  if (/(het hang|sap het|ton kho|kho|nhap them|con it)/.test(q)) {
    const out = /het hang/.test(q) && !/sap/.test(q)
    const list = products.filter((p) => (out ? p.stock === 0 : p.stock <= LOW_STOCK)).sort((a, b) => a.stock - b.stock)
    return list.length
      ? {
          text: out ? `${list.length} sản phẩm đã hết hàng:` : `${list.length} sản phẩm còn từ ${LOW_STOCK} máy trở xuống:`,
          products: list.slice(0, 5),
          link: { label: 'Mở danh sách', to: out ? '/admin/san-pham?tab=out' : '/admin/san-pham?tab=low' },
        }
      : { text: 'Kho còn đủ hàng.' }
  }

  if (/(ban chay|ban nhieu|top)/.test(q)) {
    const sold = new Map<string, number>()
    active.forEach((o) => o.lines.forEach((l) => sold.set(l.productId, (sold.get(l.productId) ?? 0) + l.quantity)))
    const top = [...sold.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
    if (!top.length) return { text: 'Chưa có dữ liệu bán hàng.' }
    return {
      text: 'Bán chạy nhất:',
      stats: top.map(([id, n]) => ({ label: products.find((p) => p.id === id)?.name ?? id, value: `${n} máy` })),
    }
  }

  if (/(them san pham|tao san pham|dang san pham|san pham moi)/.test(q)) {
    return { text: 'Mở form thêm sản phẩm:', link: { label: 'Thêm sản phẩm', to: '/admin/san-pham/moi' } }
  }

  const byName = products.filter((p) => fold(p.name).split(' ').some((w) => w.length > 2 && q.includes(w)))
  if (byName.length) return { text: byName.length === 1 ? 'Thông tin sản phẩm:' : `${byName.length} sản phẩm khớp:`, products: byName.slice(0, 4) }

  return { text: 'Mình chưa hiểu. Bạn thử hỏi về đơn hàng, doanh thu, tồn kho hoặc tên sản phẩm.', suggestions: HELP }
}
