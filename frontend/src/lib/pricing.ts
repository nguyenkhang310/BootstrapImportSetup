export const FREE_SHIPPING_FROM = 500_000
export const SHIPPING_FEE = 30_000

export function shippingFee(subtotal: number): number {
  if (subtotal <= 0) return 0
  return subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE
}

export function orderTotals(lines: { quantity: number; unitPrice: number }[]) {
  const subtotal = lines.reduce((sum, l) => sum + l.quantity * l.unitPrice, 0)
  const shipping = shippingFee(subtotal)
  return { subtotal, shipping, total: subtotal + shipping }
}

const vnd = new Intl.NumberFormat('vi-VN')

/** 190000 → "190.000 ₫" */
export function formatVnd(amount: number): string {
  return `${vnd.format(amount)} ₫`
}
