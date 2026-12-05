import { describe, expect, it } from 'vitest'
import seed from '../../../seed/seed-products.json'
import type { Order, Product } from '../api/types'
import { adminAnswer } from './adminAssistant'

const products = seed.products as Product[]
const order: Order = {
  code: 'TO250101-001',
  customer: { name: 'An', phone: '0901234567', email: 'a@b.com', address: 'HN' },
  lines: [{ productId: 'd05', productName: 'Google Pixel 6', quantity: 2, unitPrice: 4_900_000 }],
  subtotal: 9_800_000,
  shippingFee: 0,
  total: 9_800_000,
  status: 'New',
  createdAt: '2025-01-01T00:00:00.000Z',
}

describe('admin assistant', () => {
  it('lists pending orders', () => {
    expect(adminAnswer('đơn chờ xử lý', products, [order]).orders).toHaveLength(1)
  })
  it('reports revenue', () => {
    expect(adminAnswer('doanh thu', products, [order]).stats?.[0].value).toBe('9.800.000 ₫')
  })
  it('lists low stock including sold out', () => {
    expect(adminAnswer('sắp hết hàng', products, []).products?.map((p) => p.id)).toEqual(['d03', 'd08', 'd06', 'd04'])
  })
  it('finds orders by phone and code', () => {
    expect(adminAnswer('0901234567', products, [order]).orders).toHaveLength(1)
    expect(adminAnswer('to250101-001', products, [order]).orders).toHaveLength(1)
  })
})
