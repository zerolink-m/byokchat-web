import { useCallback, useEffect, useRef } from 'react'

const pressDelay = 500
const moveTolerance = 10

function isInteractive(target) {
  return target instanceof Element && Boolean(target.closest('a, button, input, select, textarea'))
}

export default function useMessageMenu(open) {
  const press = useRef(null)
  const cancel = useCallback(() => {
    if (press.current?.timer) clearTimeout(press.current.timer)
    press.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  function show(element) {
    element.focus({ preventScroll: true })
    open()
  }

  if (!open) return {}

  return {
    tabIndex: 0,
    'aria-keyshortcuts': 'Shift+F10 ContextMenu',
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0 || isInteractive(event.target)) return
      cancel()
      const element = event.currentTarget
      const state = { id: event.pointerId, x: event.clientX, y: event.clientY, opened: false }
      state.timer = setTimeout(() => {
        state.opened = true
        show(element)
      }, pressDelay)
      press.current = state
    },
    onPointerMove(event) {
      const state = press.current
      if (state?.id === event.pointerId && Math.hypot(event.clientX - state.x, event.clientY - state.y) > moveTolerance) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu(event) {
      if (isInteractive(event.target)) return
      event.preventDefault()
      const opened = press.current?.opened
      cancel()
      if (!opened) show(event.currentTarget)
    },
    onKeyDown(event) {
      if (event.target !== event.currentTarget) return
      if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
        event.preventDefault()
        show(event.currentTarget)
      }
    },
  }
}
