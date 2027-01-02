'use client'

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

type LegendEntry = { kind: 'class' | 'edge'; key: string; label: string }

// lib/mermaid/remark-mermaid.mjs passes every prop as a string.
type Props = {
  svg: string
  width: string | number
  height: string | number
  title?: string
  caption?: string
  /** JSON-encoded LegendEntry[]. */
  legend?: string
}

type DiagramStyle = CSSProperties & { '--mm-width': string; '--mm-min-width': string }

// Below this scale labels get hard to read, so the diagram scrolls instead.
const MIN_SCALE = 0.85
const MIN_ZOOM = 0.25
const MAX_ZOOM = 4
const MAX_FIT_ZOOM = 2
const ZOOM_STEP = 1.25
const WHEEL_ZOOM_SPEED = 200
// Matches the phone breakpoint in css/mermaid.css.
const PHONE_WIDTH = 640
const PHONE_START_ZOOM = 0.8

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))

const swatchClass = (key: string) => {
  const [main, ...rest] = key.split('+')
  const dashed = main === 'custom' || rest.includes('custom')
  return `mm-swatch mm-c-${main}${dashed ? ' mm-dashed' : ''}`
}

function parseLegend(legend?: string): LegendEntry[] {
  if (!legend) return []
  try {
    const entries = JSON.parse(legend)
    return Array.isArray(entries) ? entries : []
  } catch {
    return []
  }
}

function Legend({ entries }: { entries: LegendEntry[] }) {
  if (!entries.length) return null
  return (
    // Safari drops list semantics when list-style is none.
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ul className="mm-legend" role="list" aria-label="Legend">
      {entries.map((e) => (
        <li key={`${e.kind}-${e.key}`}>
          {e.kind === 'edge' ? (
            <svg
              className={`mm-swatch-edge mm-edge-${e.key}`}
              viewBox="0 0 28 12"
              aria-hidden="true"
            >
              <path className="mm-swatch-line" d="M1 6h20" />
              <path className="mm-swatch-head" d="M27 6l-8-4v8z" />
            </svg>
          ) : (
            <span className={swatchClass(e.key)} aria-hidden="true" />
          )}
          {e.label}
        </li>
      ))}
    </ul>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none">
      <path
        d={d}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const ICONS = {
  expand: 'M12 3.5h4.5V8M8 16.5H3.5V12M16.5 3.5l-5 5M3.5 16.5l5-5',
  close: 'M5 5l10 10M15 5L5 15',
  plus: 'M10 4.5v11M4.5 10h11',
  minus: 'M4.5 10h11',
  fit: 'M3.5 7V3.5H7M13 3.5h3.5V7M16.5 13v3.5H13M7 16.5H3.5V13',
}

function ToolButton({
  label,
  hint,
  shortcut,
  icon,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  shortcut?: string
  icon: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="mm-button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      // aria-disabled keeps keyboard focus on the button at the zoom limits.
      aria-disabled={disabled || undefined}
      title={hint}
      onClick={() => {
        if (!disabled) onClick()
      }}
    >
      <Icon d={icon} />
    </button>
  )
}

// Gives the second copy of the SVG its own id. The id is the only one in the SVG.
function withUniqueId(svg: string) {
  return svg.replace(/^(<svg[^>]*\sid="[^"]+)"/, '$1-full"')
}

type FullScreenProps = {
  svg: string
  width: number
  height: number
  title: string
  caption?: string
  entries: LegendEntry[]
  onClose: () => void
}

function FullScreen({ svg, width, height, title, caption, entries, onClose }: FullScreenProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const center = useRef<{ x: number; y: number } | null>(null)
  const html = useMemo(() => ({ __html: withUniqueId(svg) }), [svg])

  const fitZoom = useCallback(() => {
    const stage = stageRef.current
    const inner = stage?.firstElementChild
    if (!stage || !inner) return 1
    const css = getComputedStyle(inner)
    const padX = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight)
    const padY = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom)
    return clampZoom(
      Math.min(
        (stage.clientWidth - padX) / width,
        (stage.clientHeight - padY) / height,
        MAX_FIT_ZOOM
      )
    )
  }, [width, height])

  // Zoom around the center of the visible area.
  const applyZoom = useCallback((next: number) => {
    const stage = stageRef.current
    const prev = zoomRef.current
    const value = clampZoom(next)
    if (prev === value) return
    zoomRef.current = value
    setZoom(value)
    // A pending center already covers this burst of changes.
    if (!stage || center.current) return
    center.current = {
      x: (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth,
      y: (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight,
    }
  }, [])

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    // On phones, fitting a wide diagram would make it tiny, so start readable.
    const fit = fitZoom()
    applyZoom(dialog.clientWidth <= PHONE_WIDTH ? Math.max(fit, PHONE_START_ZOOM) : fit)
    return () => {
      root.style.overflow = overflow
      // Also runs when Next.js hides this route and keeps it mounted.
      if (dialog.open) dialog.close()
    }
  }, [applyZoom, fitZoom])

  // Scroll only once the canvas has its new size and the dialog is open.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage || !center.current) return
    const { x, y } = center.current
    center.current = null
    stage.scrollLeft = x * stage.scrollWidth - stage.clientWidth / 2
    stage.scrollTop = y * stage.scrollHeight - stage.clientHeight / 2
  }, [zoom])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      applyZoom(zoomRef.current * Math.exp(-e.deltaY / WHEEL_ZOOM_SPEED))
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [applyZoom])

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      dialogRef.current?.close()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === '+' || e.key === '=') applyZoom(zoomRef.current * ZOOM_STEP)
    else if (e.key === '-') applyZoom(zoomRef.current / ZOOM_STEP)
    else if (e.key === '0') applyZoom(fitZoom())
    else return
    e.preventDefault()
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current
    if (!stage || e.pointerType !== 'mouse' || e.button !== 0) return
    // Leave the scrollbars to the browser.
    if (e.target === stage) {
      const box = stage.getBoundingClientRect()
      if (e.clientX - box.left >= stage.clientWidth || e.clientY - box.top >= stage.clientHeight) {
        return
      }
    }
    drag.current = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop }
    stage.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current
    if (!stage || !drag.current) return
    stage.scrollLeft = drag.current.left - (e.clientX - drag.current.x)
    stage.scrollTop = drag.current.top - (e.clientY - drag.current.y)
  }
  const endDrag = () => {
    drag.current = null
  }

  return (
    <dialog
      ref={dialogRef}
      className="mm-dialog"
      aria-label={`${title}, full screen`}
      // The close event is asynchronous. Ignore one left over from a cleanup
      // that was followed by reopening, as in Strict Mode.
      onClose={() => {
        if (!dialogRef.current?.open) onClose()
      }}
      onKeyDown={onKeyDown}
    >
      <div className="mm-toolbar">
        <span className="mm-toolbar-title">{title}</span>
        <div className="mm-toolbar-actions">
          <ToolButton
            label="Zoom out"
            hint="Zoom out (-)"
            shortcut="-"
            icon={ICONS.minus}
            disabled={zoom <= MIN_ZOOM}
            onClick={() => applyZoom(zoomRef.current / ZOOM_STEP)}
          />
          <output className="mm-zoom" aria-live="polite">
            {Math.round(zoom * 100)}%
          </output>
          <ToolButton
            label="Zoom in"
            hint="Zoom in (+)"
            shortcut="Plus"
            icon={ICONS.plus}
            disabled={zoom >= MAX_ZOOM}
            onClick={() => applyZoom(zoomRef.current * ZOOM_STEP)}
          />
          <ToolButton
            label="Fit to screen"
            hint="Fit to screen (0)"
            shortcut="0"
            icon={ICONS.fit}
            onClick={() => applyZoom(fitZoom())}
          />
          <ToolButton
            label="Close full screen"
            hint="Close (Esc)"
            shortcut="Escape"
            icon={ICONS.close}
            onClick={() => dialogRef.current?.close()}
          />
        </div>
      </div>
      <div
        ref={stageRef}
        className="mm-stage"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="region"
        aria-label="Diagram canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        <div className="mm-stage-inner">
          <div
            className="mm-canvas"
            style={{ width: width * zoom, height: height * zoom }}
            dangerouslySetInnerHTML={html}
          />
        </div>
      </div>
      {(entries.length > 0 || caption) && (
        <div className="mm-dialog-footer">
          <Legend entries={entries} />
          {caption && <p className="mm-caption">{caption}</p>}
        </div>
      )}
    </dialog>
  )
}

export default function MermaidDiagram({
  svg,
  width,
  height,
  title = 'Diagram',
  caption,
  legend,
}: Props) {
  const w = Number(width)
  const h = Number(height)
  const [open, setOpen] = useState(false)
  const [scrollable, setScrollable] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const html = useMemo(() => ({ __html: svg }), [svg])
  const entries = useMemo(() => parseLegend(legend), [legend])

  // Next.js keeps visited routes mounted but hidden. Come back to a closed dialog.
  useLayoutEffect(() => () => setOpen(false), [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const check = () => setScrollable(el.scrollWidth > el.clientWidth + 1)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(el)
    return () => observer.disconnect()
  }, [w, h])

  const close = () => {
    setOpen(false)
    const trigger = triggerRef.current
    if (trigger?.getClientRects().length) trigger.focus({ preventScroll: true })
  }

  const style: DiagramStyle = {
    '--mm-width': `${w}px`,
    '--mm-min-width': `${Math.round(w * MIN_SCALE)}px`,
    aspectRatio: `${w} / ${h}`,
  }

  return (
    <div className="not-prose mm-figure-wrap">
      <figure className="mm-figure">
        <div className="mm-frame">
          <button
            ref={triggerRef}
            type="button"
            className="mm-button mm-expand"
            aria-label={`Open ${title} in full screen`}
            aria-haspopup="dialog"
            title="Open full screen"
            onClick={() => setOpen(true)}
          >
            <Icon d={ICONS.expand} />
          </button>
          <div
            ref={scrollRef}
            className="mm-scroll"
            {...(scrollable
              ? { tabIndex: 0, role: 'region', 'aria-label': `${title}, scrollable` }
              : {})}
          >
            <div className="mm-canvas mm-inline" style={style} dangerouslySetInnerHTML={html} />
          </div>
          {scrollable && (
            <p className="mm-hint">Scroll sideways or open full screen to see the whole diagram.</p>
          )}
          <Legend entries={entries} />
        </div>
        {caption && <figcaption className="mm-caption">{caption}</figcaption>}
      </figure>
      {open && (
        <FullScreen
          svg={svg}
          width={w}
          height={h}
          title={title}
          caption={caption}
          entries={entries}
          onClose={close}
        />
      )}
    </div>
  )
}
