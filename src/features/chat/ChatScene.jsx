import { useEffect, useRef } from 'react'
import { createChatScene } from './chatSceneRenderer'

const placement = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  pointerEvents: 'none',
}

export default function ChatScene({ event }) {
  const canvasRef = useRef(null)
  const rendererRef = useRef(null)
  const eventRef = useRef(event)

  useEffect(() => {
    const canvas = canvasRef.current
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')

    function dispose() {
      rendererRef.current?.dispose()
      rendererRef.current = null
    }

    function connect() {
      dispose()
      if (preference.matches) return
      try {
        rendererRef.current = createChatScene(canvas)
        rendererRef.current?.play(eventRef.current)
      } catch {
        // The CSS presentation remains available without WebGL.
      }
    }

    function loseContext(event) {
      event.preventDefault()
      dispose()
    }

    canvas.addEventListener('webglcontextlost', loseContext)
    canvas.addEventListener('webglcontextrestored', connect)
    preference.addEventListener('change', connect)
    connect()

    return () => {
      preference.removeEventListener('change', connect)
      canvas.removeEventListener('webglcontextlost', loseContext)
      canvas.removeEventListener('webglcontextrestored', connect)
      dispose()
    }
  }, [])

  useEffect(() => {
    eventRef.current = event
    rendererRef.current?.play(event)
  }, [event])

  return <canvas ref={canvasRef} className="chat-scene" style={placement} aria-hidden="true" data-scene-effect={event?.effect} />
}
