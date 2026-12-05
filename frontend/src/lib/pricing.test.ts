import { describe, expect, it } from 'vitest'
import { formatVnd, orderTotals, shippingFee } from './pricing'

describe('shipping', () => {
  it('charges 30.000 ₫ below 500.000 ₫', () => {
    expect(shippingFee(190_000)).toBe(30_000)
    expect(shippingFee(499_999)).toBe(30_000)
  })
  it('is free from 500.000 ₫', () => {
    expect(shippingFee(500_000)).toBe(0)
    expect(shippingFee(14_900_000)).toBe(0)
  })
  it('totals subtotal plus shipping', () => {
    expect(orderTotals([{ quantity: 2, unitPrice: 190_000 }])).toEqual({
      subtotal: 380_000,
      shipping: 30_000,
      total: 410_000,
    })
  })
})

describe('formatVnd', () => {
  it('uses dot separators and the dong sign', () => {
    expect(formatVnd(190_000)).toBe('190.000 ₫')
  })
})
