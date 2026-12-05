import { useMemo } from 'react'
import type { Product } from '../api'
import { useProducts } from '../api/hooks'
import { orderTotals } from '../lib/pricing'
import { useCart } from './CartContext'

export interface CartLine {
  productId: string
  quantity: number
  product: Product | undefined
  problem: 'missing' | 'sold_out' | 'over_stock' | null
}

/** Cart items joined with live product data, plus totals and any stock problems. */
export function useCartLines() {
  const cart = useCart()
  const { data: products, isLoading } = useProducts()
  return useMemo(() => {
    const lines: CartLine[] = cart.items.map((item) => {
      const product = products?.find((p) => p.id === item.productId)
      let problem: CartLine['problem'] = null
      if (products && !product) problem = 'missing'
      else if (product && product.stock === 0) problem = 'sold_out'
      else if (product && item.quantity > product.stock) problem = 'over_stock'
      return { ...item, product, problem }
    })
    const valid = lines.filter((l) => l.product && !l.problem)
    const totals = orderTotals(valid.map((l) => ({ quantity: l.quantity, unitPrice: l.product!.price })))
    return { lines, totals, hasProblems: lines.some((l) => l.problem), isLoading }
  }, [cart.items, products, isLoading])
}
