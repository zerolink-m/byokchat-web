export default function Brand() {
  return <div className="brand">
    <img className="brand-mark" src={`${import.meta.env.BASE_URL}icons/logo-512.png`} width={37} height={37} alt="" />
    <span>BYOK<span className="brand-tail"> Chat</span></span>
  </div>
}
