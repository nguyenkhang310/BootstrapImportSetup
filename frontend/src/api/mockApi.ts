import seed from '../../../seed/seed-products.json'
import { orderTotals } from '../lib/pricing'
import {
  ApiError,
  type AdminOverview,
  type Category,
  type Grade,
  type Order,
  type OrderStatus,
  type Product,
  type ProductInput,
  type ShopApi,
} from './types'

interface Db {
  products: Product[]
  orders: Order[]
  nextProductNumber: number
  nextOrderNumber: number
}

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const STORAGE_KEY = 'take-ownership.db.v1'
const LOW_STOCK_LIMIT = 3

function seedDb(): Db {
  return {
    products: structuredClone(seed.products as Product[]),
    orders: [],
    nextProductNumber: seed.products.length + 1,
    nextOrderNumber: 1,
  }
}

function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>()
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) }
}

function validateProduct(input: ProductInput) {
  if (!input.name.trim()) throw new ApiError('Tên sản phẩm không được để trống')
  if (!Number.isInteger(input.price) || input.price < 0) throw new ApiError('Giá không hợp lệ')
  if (!Number.isInteger(input.stock) || input.stock < 0) throw new ApiError('Tồn kho không hợp lệ')
  if (input.category === 'phu-kien') {
    if (input.battery !== null) throw new ApiError('Phụ kiện không có thông tin pin')
  } else if (
    input.battery === null ||
    !Number.isInteger(input.battery) ||
    input.battery < 0 ||
    input.battery > 100
  ) {
    throw new ApiError('Pin phải là số nguyên từ 0 đến 100')
  }
}

/**
 * In-browser stand-in for the backend. Data persists in localStorage and every
 * call is async with a small delay, so the UI already handles loading states.
 */
export function createMockApi(
  storage: KeyValueStorage = typeof localStorage === 'undefined' ? memoryStorage() : localStorage,
  latencyMs = 180,
): ShopApi {
  const load = (): Db => {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return seedDb()
    try {
      return JSON.parse(raw) as Db
    } catch {
      return seedDb()
    }
  }
  const save = (db: Db) => storage.setItem(STORAGE_KEY, JSON.stringify(db))
  const respond = <T>(fn: (db: Db) => T): Promise<T> =>
    new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          const db = load()
          resolve(structuredClone(fn(db)))
        } catch (err) {
          reject(err)
        }
      }, latencyMs)
    })

  const findProduct = (db: Db, id: string) => {
    const product = db.products.find((p) => p.id === id)
    if (!product) throw new ApiError('Không tìm thấy sản phẩm', 'not_found')
    return product
  }
  const findOrder = (db: Db, code: string) => {
    const order = db.orders.find((o) => o.code === code)
    if (!order) throw new ApiError('Không tìm thấy đơn hàng', 'not_found')
    return order
  }
  const newestFirst = (orders: Order[]) =>
    [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return {
    getCategories: () => respond(() => seed.categories as Category[]),
    getGrades: () => respond(() => seed.grades as Grade[]),
    listProducts: () => respond((db) => db.products),
    getProduct: (id) => respond((db) => findProduct(db, id)),

    createProduct: (input) =>
      respond((db) => {
        validateProduct(input)
        const product: Product = { ...input, id: `d${String(db.nextProductNumber).padStart(2, '0')}` }
        db.nextProductNumber += 1
        db.products.push(product)
        save(db)
        return product
      }),

    updateProduct: (id, input) =>
      respond((db) => {
        validateProduct(input)
        const product = findProduct(db, id)
        Object.assign(product, input)
        save(db)
        return product
      }),

    deleteProduct: (id) =>
      respond((db) => {
        findProduct(db, id)
        db.products = db.products.filter((p) => p.id !== id)
        save(db)
      }),

    listImages: () =>
      respond(() => [...new Set(seed.products.map((p) => p.image))].sort()),

    placeOrder: (request) =>
      respond((db) => {
        const { customer } = request
        if (!customer.name.trim() || !customer.phone.trim() || !customer.email.trim() || !customer.address.trim()) {
          throw new ApiError('Vui lòng nhập đầy đủ thông tin nhận hàng')
        }
        if (request.lines.length === 0) throw new ApiError('Giỏ hàng đang trống')

        // Validate every line before touching stock, so a failed order changes nothing.
        const lines = request.lines.map(({ productId, quantity }) => {
          const product = findProduct(db, productId)
          if (!Number.isInteger(quantity) || quantity < 1) throw new ApiError('Số lượng không hợp lệ')
          if (product.stock === 0) throw new ApiError(`${product.name} đã hết hàng`, 'out_of_stock')
          if (quantity > product.stock) {
            throw new ApiError(`${product.name} chỉ còn ${product.stock} máy`, 'out_of_stock')
          }
          return { product, quantity }
        })

        lines.forEach(({ product, quantity }) => (product.stock -= quantity))
        const orderLines = lines.map(({ product, quantity }) => ({
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice: product.price,
        }))
        const { subtotal, shipping, total } = orderTotals(orderLines)
        const now = new Date()
        const datePart = now.toISOString().slice(2, 10).replaceAll('-', '')
        const order: Order = {
          code: `TO${datePart}-${String(db.nextOrderNumber).padStart(3, '0')}`,
          customer: {
            name: customer.name.trim(),
            phone: customer.phone.trim(),
            email: customer.email.trim(),
            address: customer.address.trim(),
          },
          lines: orderLines,
          subtotal,
          shippingFee: shipping,
          total,
          status: 'New',
          createdAt: now.toISOString(),
        }
        db.nextOrderNumber += 1
        db.orders.push(order)
        save(db)
        return order
      }),

    listOrders: () => respond((db) => newestFirst(db.orders)),
    getOrder: (code) => respond((db) => findOrder(db, code)),
    findOrdersByPhone: (phone) =>
      respond((db) => newestFirst(db.orders.filter((o) => o.customer.phone === phone.trim()))),

    updateOrderStatus: (code, status: OrderStatus) =>
      respond((db) => {
        const order = findOrder(db, code)
        if (order.status === 'Cancelled') throw new ApiError('Đơn đã hủy không thể đổi trạng thái')
        if (status === 'Cancelled') {
          // Cancelling puts the items back in stock (if the product still exists).
          order.lines.forEach((line) => {
            const product = db.products.find((p) => p.id === line.productId)
            if (product) product.stock += line.quantity
          })
        }
        order.status = status
        save(db)
        return order
      }),

    getOverview: () =>
      respond((db): AdminOverview => {
        const active = db.orders.filter((o) => o.status !== 'Cancelled')
        return {
          revenue: active.reduce((sum, o) => sum + o.total, 0),
          orderCount: db.orders.length,
          lowStock: db.products
            .filter((p) => p.stock <= LOW_STOCK_LIMIT)
            .sort((a, b) => a.stock - b.stock),
        }
      }),

    resetToSeed: () =>
      respond((db) => {
        void db
        save(seedDb())
      }),
  }
}
