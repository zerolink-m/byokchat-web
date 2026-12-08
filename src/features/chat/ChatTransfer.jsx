export default function ChatTransfer({ flight, onFinish }) {
  return <div className="chat-launch-transfer" aria-hidden="true" inert
    style={{
      left: `${flight.origin.x * 100}%`, top: `${flight.origin.y * 100}%`, width: flight.width,
      '--flight-x': `${flight.dx}px`, '--flight-y': `${flight.dy}px`,
    }}
    onAnimationEnd={(event) => {
      if (event.target === event.currentTarget) onFinish(flight.revision)
    }}>
    <i className="chat-transfer-front">{Array.from(flight.text ?? '').slice(0, 180).join('')}</i>
    <i className="chat-transfer-back" />
    <i className="chat-transfer-hinge" />
  </div>
}
