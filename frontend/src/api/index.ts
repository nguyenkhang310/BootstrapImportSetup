import { createMockApi } from './mockApi'
import type { ShopApi } from './types'

/** Single entry point for data. Replace with an HTTP client for the FastAPI backend. */
export const api: ShopApi = createMockApi()

/** Resolve a seed image path ("images/x.jpg") to a URL. */
export function imageUrl(image: string | null): string | null {
  return image ? `${import.meta.env.BASE_URL}${image}` : null
}

export * from './types'
