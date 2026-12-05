// Shapes mirror the future FastAPI JSON contract.

export type CategorySlug = 'laptop' | 'dien-thoai' | 'may-tinh-bang' | 'phu-kien'
export type GradeCode = 'A' | 'B' | 'C' | 'Parts'
export type OrderStatus = 'New' | 'Shipping' | 'Completed' | 'Cancelled'

export interface Category {
  slug: CategorySlug
  name: string
}

export interface Grade {
  code: GradeCode
  name: string
}

export interface Product {
  id: string
  name: string
  category: CategorySlug
  grade: GradeCode
  /** 0–100; null for accessories. */
  battery: number | null
  /** VND, integer. */
  price: number
  stock: number
  /** Path relative to seed/, e.g. "images/pixel-6.jpg"; null when no photo. */
  image: string | null
  description: string
}

export type ProductInput = Omit<Product, 'id'>

export interface Customer {
  name: string
  phone: string
  email: string
  address: string
}

export interface OrderLine {
  productId: string
  productName: string
  quantity: number
  unitPrice: number
}

export interface Order {
  code: string
  customer: Customer
  lines: OrderLine[]
  subtotal: number
  shippingFee: number
  total: number
  status: OrderStatus
  /** ISO timestamp. */
  createdAt: string
}

export interface OrderRequest {
  customer: Customer
  lines: { productId: string; quantity: number }[]
}

export interface AdminOverview {
  revenue: number
  orderCount: number
  lowStock: Product[]
}

export class ApiError extends Error {
  constructor(
    message: string,
    public code: 'not_found' | 'out_of_stock' | 'invalid' = 'invalid',
  ) {
    super(message)
  }
}

/** Everything the UI needs from the backend. Swap the mock for an HTTP client later. */
export interface ShopApi {
  getCategories(): Promise<Category[]>
  getGrades(): Promise<Grade[]>
  listProducts(): Promise<Product[]>
  getProduct(id: string): Promise<Product>
  createProduct(input: ProductInput): Promise<Product>
  updateProduct(id: string, input: ProductInput): Promise<Product>
  deleteProduct(id: string): Promise<void>
  listImages(): Promise<string[]>
  placeOrder(request: OrderRequest): Promise<Order>
  listOrders(): Promise<Order[]>
  getOrder(code: string): Promise<Order>
  findOrdersByPhone(phone: string): Promise<Order[]>
  updateOrderStatus(code: string, status: OrderStatus): Promise<Order>
  getOverview(): Promise<AdminOverview>
  resetToSeed(): Promise<void>
}
