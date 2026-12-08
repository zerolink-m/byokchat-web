import BotAvatar from '../../components/BotAvatar'
import { Loading } from '../../components/Controls'

export default function GenerationOrb({ bot, mode, closing, children }) {
  return <div className="generation-orb" data-orb-mode={closing ? 'closing' : mode} aria-hidden={closing || undefined}>
    <div className="generation-orb-scene" aria-hidden="true">
      <i className="generation-orb-bay" />
      <i className="generation-orb-jaw generation-orb-jaw-top" />
      <i className="generation-orb-jaw generation-orb-jaw-bottom" />
      <span className="generation-orb-core"><BotAvatar bot={bot} className="generation-orb-avatar" /></span>
      <i className="generation-orbit generation-orbit-first" />
      <i className="generation-orbit generation-orbit-second" />
      <i className="generation-orbit generation-orbit-third" />
      <i className="generation-orb-feed generation-orb-feed-first" />
      <i className="generation-orb-feed generation-orb-feed-second" />
      <i className="generation-orb-feed generation-orb-feed-third" />
    </div>
    {!closing && <Loading>{children}</Loading>}
  </div>
}
