import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { CartProvider } from './cart/CartContext'
import { AdminLayout } from './components/AdminLayout'
import { StoreLayout } from './components/StoreLayout'
import { ToastProvider } from './components/Toast'
import { ButtonLink, EmptyState, Panel } from './components/ui'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { ConfirmationPage } from './pages/ConfirmationPage'
import { CreditsPage } from './pages/CreditsPage'
import { HomePage } from './pages/HomePage'
import { OrderLookupPage } from './pages/OrderLookupPage'
import { ProductPage } from './pages/ProductPage'
import { OrdersPage } from './pages/admin/OrdersPage'
import { OverviewPage } from './pages/admin/OverviewPage'
import { ProductFormPage } from './pages/admin/ProductFormPage'
import { ProductsPage } from './pages/admin/ProductsPage'
import { Compass } from './components/icons'

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 5_000 } },
})

function NotFound() {
  return (
    <div className="container-shop py-12">
      <Panel>
        <EmptyState
          icon={<Compass className="size-7" />}
          title="Không tìm thấy trang"
          description="Đường dẫn không tồn tại hoặc đã thay đổi."
          action={<ButtonLink to="/">Về cửa hàng</ButtonLink>}
        />
      </Panel>
    </div>
  )
}

const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/san-pham/:id', element: <ProductPage /> },
      { path: '/gio-hang', element: <CartPage /> },
      { path: '/thanh-toan', element: <CheckoutPage /> },
      { path: '/dat-hang-thanh-cong/:code', element: <ConfirmationPage /> },
      { path: '/tra-cuu-don-hang', element: <OrderLookupPage /> },
      { path: '/ghi-nhan-anh', element: <CreditsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'san-pham', element: <ProductsPage /> },
      { path: 'san-pham/moi', element: <ProductFormPage /> },
      { path: 'san-pham/:id', element: <ProductFormPage /> },
      { path: 'don-hang', element: <OrdersPage /> },
    ],
  },
])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </CartProvider>
    </QueryClientProvider>
  )
}
