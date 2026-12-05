import { describe, expect, it } from 'vitest'
import seed from '../../../seed/seed-products.json'
import type { Product } from '../api/types'
import { answer } from './assistant'

const products = seed.products as Product[]
const ids = (q: string) => answer(q, products).products?.map((p) => p.id) ?? []

describe('assistant', () => {
  it('filters by category and price', () => {
    expect(ids('laptop dưới 10 triệu')).toEqual(['d02'])
  })
  it('understands brands and battery', () => {
    expect(ids('iphone')).toEqual(['d04'])
    expect(ids('điện thoại pin trên 85')).toEqual(['d04'])
  })
  it('handles grade and cheapest', () => {
    expect(ids('máy như mới rẻ nhất')).toEqual(['d09'])
  })
  it('answers shipping', () => {
    expect(answer('phí ship bao nhiêu', products).text).toContain('500.000')
  })
})
