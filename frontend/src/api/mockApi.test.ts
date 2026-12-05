import { describe, expect, it } from 'vitest'
import { createMockApi, type KeyValueStorage } from './mockApi'

function freshApi() {
  const map = new Map<string, string>()
  const storage: KeyValueStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
  }
  return createMockApi(storage, 0)
}

const customer = { name: 'Nguyễn An', phone: '0901234567', email: 'an@example.com', address: '1 Lê Lợi, Q.1' }

describe('stock', () => {
  it('lowers stock and creates a New order', async () => {
    const api = freshApi()
    const order = await api.placeOrder({ customer, lines: [{ productId: 'd01', quantity: 2 }] })
    expect(order.status).toBe('New')
    expect(order.total).toBe(29_800_000)
    expect((await api.getProduct('d01')).stock).toBe(2)
    expect(await api.listOrders()).toHaveLength(1)
  })

  it('refuses sold-out products and quantities above stock without changing stock', async () => {
    const api = freshApi()
    await expect(api.placeOrder({ customer, lines: [{ productId: 'd03', quantity: 1 }] })).rejects.toThrow()
    await expect(
      api.placeOrder({ customer, lines: [{ productId: 'd09', quantity: 1 }, { productId: 'd04', quantity: 4 }] }),
    ).rejects.toThrow()
    expect((await api.getProduct('d09')).stock).toBe(30)
    expect(await api.listOrders()).toHaveLength(0)
  })

  it('puts items back when an order is cancelled', async () => {
    const api = freshApi()
    const order = await api.placeOrder({ customer, lines: [{ productId: 'd05', quantity: 3 }] })
    await api.updateOrderStatus(order.code, 'Cancelled')
    expect((await api.getProduct('d05')).stock).toBe(8)
    expect((await api.getOverview()).revenue).toBe(0)
  })
})
