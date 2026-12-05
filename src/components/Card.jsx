import React from 'react';
import { getInitials } from '../data/familyData.js';
import { isSafePhotoUrl } from '../data/schema.js';
import { getDefaultAvatarUrl } from '../utils/defaultAvatar.js';

const GARLAND_FLOWERS = [
  { cx: 10, cy: 61, r: 4.1, fill: '#F59E0B' },
  { cx: 14, cy: 71, r: 3.6, fill: '#E15241' },
  { cx: 20, cy: 80, r: 4.3, fill: '#FBBF24' },
  { cx: 28, cy: 87, r: 3.6, fill: '#FEF3C7' },
  { cx: 38, cy: 91, r: 4.4, fill: '#F59E0B' },
  { cx: 50, cy: 93, r: 4.9, fill: '#E15241' },
  { cx: 62, cy: 91, r: 4.4, fill: '#F59E0B' },
  { cx: 72, cy: 87, r: 3.6, fill: '#FEF3C7' },
  { cx: 80, cy: 80, r: 4.3, fill: '#FBBF24' },
  { cx: 86, cy: 71, r: 3.6, fill: '#E15241' },
  { cx: 90, cy: 61, r: 4.1, fill: '#F59E0B' }
];

function GarlandOverlay() {
  return (
    <svg className="av-garland" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M 9 59 A 43 43 0 0 0 91 59"
        fill="none"
        stroke="#4D7C4F"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.88"
      />
      {GARLAND_FLOWERS.map((fl, idx) => (
        <circle
          key={idx}
          cx={fl.cx}
          cy={fl.cy}
          r={fl.r}
          fill={fl.fill}
          stroke="#9A3412"
          strokeWidth="0.65"
        />
      ))}
      <circle cx="50" cy="93" r="2.1" fill="#FDE68A" />
    </svg>
  );
}

export function Avatar({ photo, label = '', text = '?', big = false, gender = '', late = false }) {
  const genderClass = gender === 'M' ? ' is-male' : gender === 'F' ? ' is-female' : '';
  const safePhoto = typeof photo === 'string' && isSafePhotoUrl(photo) ? photo.trim() : '';
  return (
    <div className={`av-wrap${big ? " big" : ""}${late ? " is-late" : ""}`}>
      <div className={`av${big ? " big" : ""}${genderClass}`}>
        {safePhoto ? (
          <img src={safePhoto} alt={label || ''} loading="lazy" decoding="async" />
        ) : (
          <span>{text || '?'}</span>
        )}
      </div>
      {late && <GarlandOverlay />}
    </div>
  );
}

export const Card = React.memo(function Card({
  person,
  pos,
  cardHeight = 138,
  relationLabel = '',
  photo,
  isMe = false,
  isHit = false,
  isDim = false,
  t,
  displayName,
  onClick,
  onKeyDown,
  zoom = 1
}) {
  if (!person || !person.id) return null;

  const translate =
    typeof t === 'function'
      ? t
      : (key, arg) => {
          if (key === 'photoOf') return `Photo of ${arg || ''}`;
          if (key === 'lateTag') return 'Late';
          return key;
        };

  const resolvedName =
    typeof displayName === 'function'
      ? displayName(person.id)
      : person.name || person.hi || person.id;
  const name = resolvedName || person.name || person.id || '';
  const initials = getInitials(name);
  const safeZoom = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const isCompact = safeZoom < 0.6;
  const genderClass = person.g === 'M' ? ' is-male' : person.g === 'F' ? ' is-female' : '';
  const lateClass = person.late ? ' is-late' : '';
  const resolvedGender =
    person.g === 'M' || person.g === 'F'
      ? person.g
      : typeof person.gender === 'string' && person.gender.trim().toLowerCase() === 'female'
        ? 'F'
        : typeof person.gender === 'string' && person.gender.trim().toLowerCase() === 'male'
          ? 'M'
          : '';
  const safeX = Number.isFinite(pos?.x) ? pos.x : 0;
  const safeY = Number.isFinite(pos?.y) ? pos.y : 0;
  const safeHeight = Number.isFinite(cardHeight) && cardHeight > 0 ? cardHeight : 138;
  const cleanRelLabel = typeof relationLabel === 'string' ? relationLabel.trim() : '';
  const hasCustomPhoto = typeof photo === 'string' && isSafePhotoUrl(photo);
  const resolvedPhoto = hasCustomPhoto ? photo : getDefaultAvatarUrl(person);

  const handleKeyDown = (e) => {
    onKeyDown?.(e);
    if (!e.defaultPrevented && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick?.(e);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      data-person-id={person.id}
      className={`card${genderClass}${lateClass}${isMe ? " me" : ""}${isHit ? " hit" : ""}${isDim ? " dim" : ""}${isCompact ? " is-compact" : ""}`}
      style={{
        left: `${safeX}px`,
        top: `${safeY}px`,
        width: "96px",
        height: `${safeHeight}px`
      }}
      aria-label={cleanRelLabel ? `${name}, ${cleanRelLabel}` : name}
      onClick={onClick}
      onKeyDown={handleKeyDown}
    >
      <Avatar
        photo={resolvedPhoto}
        label={translate("photoOf", name)}
        text={initials}
        gender={resolvedGender || person.g}
        late={Boolean(person.late)}
      />
      {!isCompact && <span className="nm">{name}</span>}
      {!isCompact && cleanRelLabel && <span className="rl">{cleanRelLabel}</span>}
      {!isCompact && person.late && <span className="tag">{translate("lateTag")}</span>}
    </div>
  );
});

export default Card;
