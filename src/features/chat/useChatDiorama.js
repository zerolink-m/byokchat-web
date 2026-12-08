import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const prefersReducedMotion = () => reduceMotion.matches

function watchMotion(callback) {
  reduceMotion.addEventListener('change', callback)
  return () => reduceMotion.removeEventListener('change', callback)
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function centerIn(rect, stage) {
  return {
    x: clamp((rect.left + rect.width / 2 - stage.left) / stage.width, 0, 1),
    y: clamp((rect.top + rect.height / 2 - stage.top) / stage.height, 0, 1),
  }
}

function findAnchor(room, cue) {
  if (cue.messageId != null) {
    const row = room.querySelector(`[data-message-id="${CSS.escape(String(cue.messageId))}"]`)
    if (row) return row.querySelector('.message-motion') ?? row
  }
  const selectors = {
    launch: '.composer', wait: '.generation-orb-scene', stream: '[data-motion-stage="stream"]',
    menu: 'dialog[open], .variant-toggle[aria-expanded="true"]',
  }
  return (selectors[cue.effect] && room.querySelector(selectors[cue.effect])) || room
}

function launchDestination(room) {
  return room.querySelector('[data-motion-stage="launch"]') ?? Array.from(room.querySelectorAll('.user-message .message-motion')).at(-1)
}

function joltNeighbors(anchor, stage, delay = 0) {
  const row = anchor?.closest('.message')
  if (!row) return []
  const animations = []
  for (const [neighbor, direction] of [[row.previousElementSibling, -1], [row.nextElementSibling, 1]]) {
    if (!neighbor?.matches('.message') || !neighbor.animate) continue
    const rect = neighbor.getBoundingClientRect()
    if (rect.bottom < stage.top || rect.top > stage.bottom) continue
    animations.push(neighbor.animate([
      { transform: 'none' },
      { transform: `perspective(700px) translateX(${direction * 11}px) translateZ(-26px) rotateY(${direction * 8}deg)`, offset: .24 },
      { transform: `perspective(700px) translateX(${-direction * 3}px) rotateY(${-direction * 2}deg)`, offset: .63 },
      { transform: 'none' },
    ], { duration: 640, delay, easing: 'cubic-bezier(.16,.76,.26,1)' }))
  }
  return animations
}

export function useChatDiorama(enabled, ready, generating, streaming, threadRef) {
  const reduced = useSyncExternalStore(watchMotion, prefersReducedMotion)
  const active = enabled && !reduced
  const roomRef = useRef(null)
  const revision = useRef(0)
  const [cue, setCue] = useState(null)
  const [launch, setLaunch] = useState(null)
  const [sceneEvent, setSceneEvent] = useState(null)
  const [transfer, setTransfer] = useState(null)
  const [closingChamber, setClosingChamber] = useState(false)
  const chamberWasOpen = useRef(false)
  const scrollY = useRef(null)
  const scrollStop = useRef(0)

  const trigger = useCallback((effect, options = {}) => {
    if (!active) return
    const next = { ...options, effect, revision: ++revision.current }
    setCue(next)
    if (effect === 'launch') setLaunch(next)
  }, [active])

  useEffect(() => {
    if (ready) trigger('entry')
  }, [ready, trigger])

  useEffect(() => {
    if (!active) {
      setCue(null)
      setLaunch(null)
      return
    }
    if (!generating) {
      setCue((current) => current?.active ? null : current)
      return
    }
    if (streaming) {
      trigger('stream', { active: true })
      return
    }
    const timer = window.setTimeout(() => trigger('wait', { active: true }), 650)
    return () => window.clearTimeout(timer)
  }, [active, generating, streaming, trigger])

  useLayoutEffect(() => {
    const open = active && generating && !streaming
    const closing = active && chamberWasOpen.current && !open
    chamberWasOpen.current = open
    setClosingChamber(closing)
    if (!closing) return
    const timer = window.setTimeout(() => setClosingChamber(false), 560)
    return () => window.clearTimeout(timer)
  }, [active, generating, streaming])

  useLayoutEffect(() => {
    if (!active || !cue) {
      setSceneEvent(null)
      if (!active) setTransfer(null)
      return
    }

    let impacts = []
    const frame = requestAnimationFrame(() => {
      const room = roomRef.current
      if (!room) return
      const stage = room.getBoundingClientRect()
      if (!stage.width || !stage.height) return
      const anchor = findAnchor(room, cue)
      const rect = anchor.getBoundingClientRect()
      const origin = cue.effect === 'entry' ? { x: .5, y: .62 } : centerIn(rect, stage)
      const event = { ...cue, ...origin, width: rect.width / stage.width, height: rect.height / stage.height }

      if (cue.effect === 'launch') {
        const end = launchDestination(room)?.getBoundingClientRect()
        const target = end ? centerIn(end, stage) : { x: .58, y: .68 }
        Object.assign(event, { endX: target.x, endY: target.y })
      } else if (['arrive', 'apply', 'fracture', 'retry'].includes(cue.effect)) {
        impacts = joltNeighbors(anchor, stage)
      }

      delete event.text
      setSceneEvent(event)
    })

    return () => {
      cancelAnimationFrame(frame)
      impacts.forEach((animation) => animation.cancel())
    }
  }, [active, cue])

  useLayoutEffect(() => {
    if (!active || !launch) return
    let impacts = []
    const frame = requestAnimationFrame(() => {
      const room = roomRef.current
      if (!room) return
      const stage = room.getBoundingClientRect()
      const originRect = room.querySelector('.composer')?.getBoundingClientRect()
      if (!originRect || !stage.width || !stage.height) return
      const destination = launchDestination(room)
      const end = destination?.getBoundingClientRect()
      const origin = centerIn(originRect, stage)
      const target = end ? centerIn(end, stage) : { x: .58, y: .68 }
      setTransfer({ revision: launch.revision, text: launch.text, origin,
        dx: (target.x - origin.x) * stage.width, dy: (target.y - origin.y) * stage.height,
        width: Math.min(end?.width || originRect.width, stage.width - 16) })
      impacts = joltNeighbors(destination, stage, 510)
    })
    return () => {
      cancelAnimationFrame(frame)
      impacts.forEach((animation) => animation.cancel())
    }
  }, [active, launch])

  function scroll(node) {
    const previous = scrollY.current
    scrollY.current = node.scrollTop
    if (!active || previous === null || previous === node.scrollTop) return
    const tilt = clamp((previous - node.scrollTop) * .17, -11, 11)
    node.style.setProperty('--chat-scroll-tilt', `${tilt}deg`)
    node.dataset.chatScrolling = 'true'
    window.clearTimeout(scrollStop.current)
    scrollStop.current = window.setTimeout(() => {
      node.style.setProperty('--chat-scroll-tilt', '0deg')
      delete node.dataset.chatScrolling
    }, 140)
  }

  useEffect(() => {
    const thread = threadRef.current
    return () => {
      window.clearTimeout(scrollStop.current)
      thread?.style.removeProperty('--chat-scroll-tilt')
      if (thread) delete thread.dataset.chatScrolling
    }
  }, [active, threadRef])

  function finishTransfer(revision) {
    setTransfer((current) => current?.revision === revision ? null : current)
  }

  return { active, roomRef, trigger, sceneEvent, transfer, finishTransfer, closingChamber, scroll }
}
