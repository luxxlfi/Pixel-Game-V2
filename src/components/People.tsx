import type { Bubble, Neighbour } from '../hooks/useVillage';

/** What somebody in the village just said, above their head. The list of the chat has the same for screen readers. */
export function ChatBubble({ id, name, text }: Bubble) {
  return <div className="speech chat-bubble away" data-head={id} aria-hidden="true"><div className="speech-box"><b className="name-tag">{name}</b><p>{text}</p></div></div>;
}

interface PersonCardProps extends Neighbour {
  isMuted: boolean;
  onMute: (who: string, isMuted: boolean) => void;
}

/** Who somebody is, above their head, after the player has touched them. */
export function PersonCard({ id, who, name, level, isMuted, onMute }: PersonCardProps) {
  return (
    <div className="speech person-card away" data-head={id}>
      <div className="speech-box" role="dialog" aria-label={name}>
        <b className="name-tag">{name}</b>
        <p>Level {level}</p>
        {/* Only those who are logged in can talk. */}
        {who && <button type="button" className="button wood" onClick={() => onMute(who, !isMuted)}>{isMuted ? 'Dengar lagi' : 'Bisukan'}</button>}
      </div>
    </div>
  );
}
