import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartItem {
  productId: string
  quantity: number
}

interface LastAdded {
  productId: string
  quantity: number
  at: number
}

interface CartValue {
  items: CartItem[]
  count: number
  lastAdded: LastAdded | null
  quantityOf(productId: string): number
  add(productId: string, quantity: number): void
  setQuantity(productId: string, quantity: number): void
  remove(productId: string): void
  clear(): void
  dismissLastAdded(): void
}

const STORAGE_KEY = 'take-ownership.cart.v1'
const CartContext = createContext<CartValue | null>(null)

function readStored(): CartItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed.filter((i) => typeof i?.productId === 'string' && Number.isInteger(i?.quantity) && i.quantity > 0)
      : []
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readStored)
  const [lastAdded, setLastAdded] = useState<LastAdded | null>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const add = useCallback((productId: string, quantity: number) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === productId)
      if (existing) {
        return prev.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + quantity } : i))
      }
      return [...prev, { productId, quantity }]
    })
    setLastAdded({ productId, quantity, at: Date.now() })
  }, [])

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.productId !== productId)
        : prev.map((i) => (i.productId === productId ? { ...i, quantity } : i)),
    )
  }, [])

  const remove = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId))
  }, [])

  const value = useMemo<CartValue>(
    () => ({
      items,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      lastAdded,
      quantityOf: (id) => items.find((i) => i.productId === id)?.quantity ?? 0,
      add,
      setQuantity,
      remove,
      clear: () => setItems([]),
      dismissLastAdded: () => setLastAdded(null),
    }),
    [items, lastAdded, add, setQuantity, remove],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
