import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Order, Product } from '../api'
import { useOrders, useProducts } from '../api/hooks'
import { useCart } from '../cart/CartContext'
import { adminAnswer } from '../lib/adminAssistant'
import { answer, type AssistantReply } from '../lib/assistant'
import { LOW_STOCK, formatDateTime } from '../lib/catalog'
import { formatVnd } from '../lib/pricing'
import { ArrowUp, Grip, Plus, X } from './icons'
import { LogoMark } from './Logo'
import { StatusBadge } from './StatusBadge'
import { GradeBadge, ProductImage, cx } from './ui'

type Variant = 'store' | 'admin'
interface Message extends AssistantReply {
  id: number
  from: 'bot' | 'user'
}

const CONFIG: Record<Variant, { subtitle: string; greeting: string; suggestions: string[]; placeholder: string }> = {
  store: {
    subtitle: 'Trợ lý bán hàng',
    greeting: 'Chào bạn, mình là trợ lý của Take Ownership. Bạn cần tìm máy gì?',
    suggestions: ['Laptop dưới 10 triệu', 'iPhone', 'Pin trên 85%', 'Phí giao hàng'],
    placeholder: 'Ví dụ: laptop dưới 10 triệu',
  },
  admin: {
    subtitle: 'Trợ lý quản trị',
    greeting: 'Chào bạn. Mình xem nhanh đơn hàng, doanh thu và tồn kho giúp bạn.',
    suggestions: ['Đơn chờ xử lý', 'Doanh thu', 'Sắp hết hàng', 'Bán chạy nhất'],
    placeholder: 'Hỏi về đơn, doanh thu, tồn kho',
  },
}

const BUBBLE = 56
const MARGIN = 24

function greeting(variant: Variant): Message {
  const c = CONFIG[variant]
  return { id: 0, from: 'bot', text: c.greeting, suggestions: c.suggestions }
}

/** Remembered bubble position: which edge it docks to and its vertical offset. */
function useDockPosition(key: string) {
  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (v && (v.side === 'left' || v.side === 'right') && typeof v.y === 'number') return v as { side: 'left' | 'right'; y: number }
    } catch {
      /* ignore */
    }
    return { side: 'right' as const, y: -1 }
  }
  const [dock, setDock] = useState(read)
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const clampY = (y: number) => Math.min(Math.max(y, MARGIN), viewport.h - BUBBLE - MARGIN)
  const y = clampY(dock.y < 0 ? viewport.h - BUBBLE - MARGIN : dock.y)
  const x = dock.side === 'left' ? MARGIN : viewport.w - BUBBLE - MARGIN
  const save = (side: 'left' | 'right', ny: number) => {
    const next = { side, y: clampY(ny) }
    setDock(next)
    localStorage.setItem(key, JSON.stringify(next))
  }
  return { x, y, side: dock.side, viewport, save, clampY }
}

export function AssistantWidget({ variant }: { variant: Variant }) {
  const config = CONFIG[variant]
  const chatKey = `take-ownership.chat.${variant}.v2`
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(chatKey) ?? 'null')
      return Array.isArray(saved) && saved.length ? saved : [greeting(variant)]
    } catch {
      return [greeting(variant)]
    }
  })
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const { data: products = [] } = useProducts()
  const { data: orders = [] } = useOrders()
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const dock = useDockPosition(`take-ownership.bubble.${variant}`)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{ startX: number; startY: number; offX: number; offY: number; moved: boolean } | null>(null)

  useEffect(() => sessionStorage.setItem(chatKey, JSON.stringify(messages)), [messages, chatKey])
  useLayoutEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, typing, open])
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => inputRef.current?.focus(), 250)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const send = useCallback(
    (text: string) => {
      const value = text.trim()
      if (!value || typing) return
      setMessages((m) => [...m, { id: Date.now(), from: 'user', text: value }])
      setInput('')
      setTyping(true)
      setTimeout(() => {
        const reply = variant === 'store' ? answer(value, products) : adminAnswer(value, products, orders)
        setMessages((m) => [...m, { id: Date.now() + 1, from: 'bot', ...reply }])
        setTyping(false)
      }, 550 + Math.random() * 350)
    },
    [typing, variant, products, orders],
  )

  /* ---------- Dragging ---------- */
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* capture is an enhancement only */
    }
    dragRef.current = { startX: e.clientX, startY: e.clientY, offX: e.clientX - dock.x, offY: e.clientY - dock.y, moved: false }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current
    if (!d) return
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 5) return
    d.moved = true
    setDrag({
      x: Math.min(Math.max(e.clientX - d.offX, 8), dock.viewport.w - BUBBLE - 8),
      y: Math.min(Math.max(e.clientY - d.offY, 8), dock.viewport.h - BUBBLE - 8),
    })
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current
    dragRef.current = null
    if (!d) return
    if (!d.moved) {
      setOpen((o) => !o)
      return
    }
    const finalX = e.clientX - d.offX
    dock.save(finalX + BUBBLE / 2 < dock.viewport.w / 2 ? 'left' : 'right', e.clientY - d.offY)
    setDrag(null)
  }

  const bx = drag?.x ?? dock.x
  const by = drag?.y ?? dock.y

  /* ---------- Panel placement next to the bubble ---------- */
  const panelW = 384
  const panelH = Math.min(580, dock.viewport.h - 2 * MARGIN - BUBBLE - 12)
  const above = dock.y + BUBBLE / 2 > dock.viewport.h / 2
  const rawTop = above ? dock.y - 12 - panelH : dock.y + BUBBLE + 12
  const panelTop = Math.min(Math.max(rawTop, 16), dock.viewport.h - panelH - 16)
  // Not enough room above/below: open beside the bubble instead of covering it.
  const overlaps = panelTop < dock.y + BUBBLE && panelTop + panelH > dock.y
  const panelLeft = overlaps
    ? dock.side === 'left'
      ? dock.x + BUBBLE + 12
      : dock.x - 12 - panelW
    : dock.side === 'left'
      ? MARGIN
      : dock.viewport.w - panelW - MARGIN
  const origin = overlaps ? `center ${dock.side}` : `${above ? 'bottom' : 'top'} ${dock.side}`

  return (
    <>
      <div
        role="dialog"
        aria-label={`Take Ownership, ${config.subtitle}`}
        aria-hidden={!open}
        style={{ top: panelTop, left: panelLeft, width: panelW, height: panelH, transformOrigin: origin }}
        className={cx(
          'fixed z-[55] flex flex-col overflow-hidden rounded-[26px] bg-white shadow-[0_30px_80px_-20px_rgb(7_59_76/0.45),0_0_0_1px_rgb(7_59_76/0.05)]',
          'transition-[opacity,transform] duration-[420ms] ease-[var(--ease-out)]',
          open ? 'scale-100 opacity-100' : 'pointer-events-none scale-[0.9] opacity-0',
        )}
      >
        <header className="flex items-center gap-3 bg-midnight px-5 py-4 text-white">
          <div className="relative">
            <LogoMark className="size-9 [&_rect]:fill-white/10" />
            <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-sea ring-2 ring-midnight" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-tight">Take Ownership</p>
            <p className="text-[12px] text-mist">{config.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setMessages([greeting(variant)])}
            tabIndex={open ? 0 : -1}
            className="rounded-full px-2.5 py-1 text-[12px] text-mist transition hover:bg-white/10 hover:text-white"
          >
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Đóng trợ lý"
            tabIndex={open ? 0 : -1}
            className="grid size-8 place-items-center rounded-full text-mist transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </header>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#f7f9fa] px-4 py-5" aria-live="polite">
          {messages.map((m) => (
            <MessageView key={m.id} message={m} variant={variant} products={products} onPick={send} onNavigate={() => setOpen(false)} />
          ))}
          {typing && (
            <div className="chat-msg flex w-fit items-center gap-1 rounded-[18px] rounded-bl-md bg-white px-4 py-3 shadow-[0_1px_2px_rgb(7_59_76/0.06)]">
              {[0, 1, 2].map((i) => (
                <span key={i} className="chat-dot size-1.5 rounded-full bg-muted" style={{ animationDelay: `${i * 140}ms` }} />
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(input)
          }}
          className="flex items-center gap-2 bg-white p-3 shadow-[0_-1px_0_var(--color-hairline)]"
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={config.placeholder}
            aria-label="Nhập câu hỏi"
            tabIndex={open ? 0 : -1}
            className="h-11 flex-1 rounded-full bg-canvas px-4 text-[14px] outline-none transition placeholder:text-faint focus:bg-white focus:ring-2 focus:ring-cerulean"
          />
          <button
            type="submit"
            disabled={!input.trim() || typing}
            aria-label="Gửi"
            tabIndex={open ? 0 : -1}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-midnight text-white transition-[transform,background-color] duration-200 hover:bg-midnight-deep active:scale-90 disabled:bg-rail disabled:text-faint"
          >
            <ArrowUp className="size-[18px]" />
          </button>
        </form>
      </div>

      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          dragRef.current = null
          setDrag(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setOpen((o) => !o)
          }
        }}
        aria-label={open ? 'Đóng trợ lý' : `Mở ${config.subtitle.toLowerCase()}. Kéo để di chuyển`}
        aria-expanded={open}
        style={{ left: bx, top: by, touchAction: 'none' }}
        className={cx(
          'group fixed z-[56] grid size-14 select-none place-items-center rounded-full bg-midnight text-white',
          'shadow-[0_14px_34px_-10px_rgb(7_59_76/0.65)]',
          drag
            ? 'scale-110 cursor-grabbing shadow-[0_22px_44px_-12px_rgb(7_59_76/0.7)]'
            : 'cursor-grab transition-[left,top,transform] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] hover:scale-105 active:scale-95',
        )}
      >
        <span className={cx('absolute inset-0 grid place-items-center transition-[opacity,transform] duration-300', open ? 'rotate-90 scale-50 opacity-0' : 'opacity-100')}>
          <LogoMark className="size-8 [&_rect]:fill-transparent" />
          <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-sea ring-2 ring-midnight" />
        </span>
        <span className={cx('absolute inset-0 grid place-items-center transition-[opacity,transform] duration-300', open ? 'opacity-100' : '-rotate-90 scale-50 opacity-0')}>
          <X className="size-5" />
        </span>
        {!open && !drag && (
          <span
            className={cx(
              'pointer-events-none absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-midnight px-3.5 py-2 text-[13px] font-medium text-white opacity-0 shadow-pop transition-[opacity,transform] duration-300 group-hover:opacity-100',
              dock.side === 'right' ? 'right-[calc(100%+10px)] translate-x-1 group-hover:translate-x-0' : 'left-[calc(100%+10px)] -translate-x-1 group-hover:translate-x-0',
            )}
          >
            {config.subtitle}
            <span className="flex items-center gap-0.5 text-[12px] text-mist">
              <Grip className="size-3.5" />
              kéo để di chuyển
            </span>
          </span>
        )}
      </button>
    </>
  )
}

function MessageView({
  message,
  variant,
  products,
  onPick,
  onNavigate,
}: {
  message: Message
  variant: Variant
  products: Product[]
  onPick: (t: string) => void
  onNavigate: () => void
}) {
  if (message.from === 'user')
    return (
      <div className="chat-msg ml-auto w-fit max-w-[80%] rounded-[18px] rounded-br-md bg-midnight px-4 py-2.5 text-[14px] leading-snug text-white">
        {message.text}
      </div>
    )
  return (
    <div className="chat-msg max-w-[94%] space-y-2">
      <div className="w-fit rounded-[18px] rounded-bl-md bg-white px-4 py-2.5 text-[14px] leading-snug shadow-[0_1px_2px_rgb(7_59_76/0.06)]">
        {message.text}
      </div>
      {message.stats && (
        <div className="grid grid-cols-1 gap-1.5 rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgb(7_59_76/0.06)]">
          {message.stats.map((s) => (
            <div key={s.label} className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate text-muted">{s.label}</span>
              <span className="num shrink-0 font-semibold">{s.value}</span>
            </div>
          ))}
        </div>
      )}
      {message.products?.map((p) => {
        const live = products.find((x) => x.id === p.id) ?? p
        return variant === 'store' ? (
          <StoreProduct key={p.id} product={live} onNavigate={onNavigate} />
        ) : (
          <AdminProduct key={p.id} product={live} onNavigate={onNavigate} />
        )
      })}
      {message.orders?.map((o) => (
        <OrderRow key={o.code} order={o} onNavigate={onNavigate} />
      ))}
      {message.link && (
        <Link
          to={message.link.to}
          onClick={onNavigate}
          className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[13px] font-semibold text-cerulean-ink shadow-[0_1px_2px_rgb(7_59_76/0.06)] hover:bg-canvas"
        >
          {message.link.label}
        </Link>
      )}
      {message.suggestions && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {message.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onPick(s)}
              className="h-8 rounded-full bg-white px-3 text-[13px] text-midnight shadow-[inset_0_0_0_1px_var(--color-hairline)] transition hover:bg-midnight hover:text-white hover:shadow-none"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const rowClass = 'flex items-center gap-3 rounded-2xl bg-white p-2 pr-2.5 shadow-[0_1px_2px_rgb(7_59_76/0.06)] transition hover:shadow-card-hover'

function StoreProduct({ product, onNavigate }: { product: Product; onNavigate: () => void }) {
  const cart = useCart()
  const soldOut = product.stock === 0
  const canAdd = !soldOut && cart.quantityOf(product.id) < product.stock
  return (
    <div className={rowClass}>
      <Link to={`/san-pham/${product.id}`} onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3">
        <ProductImage image={product.image} alt="" className="size-14 shrink-0 rounded-xl bg-white" dimmed={soldOut} imgClassName="rounded-lg" />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold">{product.name}</p>
          <div className="mt-0.5 flex items-center gap-2">
            <GradeBadge grade={product.grade} size="sm" />
            {product.battery !== null && <span className="num text-[12px] text-muted">Pin {product.battery}%</span>}
          </div>
          <p className={cx('num mt-0.5 text-[13px] font-semibold', soldOut && 'text-faint')}>
            {formatVnd(product.price)}
            {soldOut && <span className="ml-1.5 font-medium text-raspberry-ink">Hết hàng</span>}
          </p>
        </div>
      </Link>
      <button
        type="button"
        disabled={!canAdd}
        onClick={() => cart.add(product.id, 1)}
        aria-label={`Thêm ${product.name} vào giỏ`}
        className="grid size-8 shrink-0 place-items-center rounded-full bg-midnight text-white transition hover:scale-110 active:scale-95 disabled:bg-canvas disabled:text-faint disabled:hover:scale-100"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

function AdminProduct({ product, onNavigate }: { product: Product; onNavigate: () => void }) {
  return (
    <Link to={`/admin/san-pham/${product.id}`} onClick={onNavigate} className={rowClass}>
      <ProductImage image={product.image} alt="" className="size-12 shrink-0 rounded-xl bg-white" imgClassName="rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{product.name}</p>
        <p className="num text-[12px] text-muted">{formatVnd(product.price)}</p>
      </div>
      <span
        className={cx(
          'num shrink-0 text-[12px] font-semibold',
          product.stock === 0 ? 'text-raspberry-ink' : product.stock <= LOW_STOCK ? 'text-coral-ink' : 'text-muted',
        )}
      >
        {product.stock === 0 ? 'Hết hàng' : `Kho ${product.stock}`}
      </span>
    </Link>
  )
}

function OrderRow({ order, onNavigate }: { order: Order; onNavigate: () => void }) {
  return (
    <Link to={`/admin/don-hang?tab=${order.status}`} onClick={onNavigate} className={cx(rowClass, 'px-3 py-2.5')}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold">{order.customer.name}</p>
        <p className="text-[12px] text-muted">
          <span className="mono">{order.code}</span> · <span className="num">{formatDateTime(order.createdAt)}</span>
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="num text-[13px] font-semibold">{formatVnd(order.total)}</span>
        <StatusBadge status={order.status} />
      </div>
    </Link>
  )
}
