interface UserAvatarIconProps {
  avatarUrl?: string | null;
  gender?: string | null;
  alt?: string;
  sizeClass?: string;
}

export function UserAvatarIcon({
  avatarUrl,
  gender,
  alt = 'User profile picture',
  sizeClass = 'w-9 h-9',
}: UserAvatarIconProps) {
  const normalizedGender = (gender || '').toUpperCase();
  const variant = normalizedGender === 'F' ? 'female' : normalizedGender === 'M' ? 'male' : 'neutral';

  if (avatarUrl) {
    return (
      <div
        data-cursor="no-invert"
        data-pfp-no-invert="true"
        className={`${sizeClass} rounded-full overflow-hidden border-2 border-primary/40 bg-primary/10 shrink-0`}
        data-avatar-type="image"
      >
        <img src={avatarUrl} alt={alt} className="w-full h-full object-cover" />
      </div>
    );
  }

  return (
    <div
      data-cursor="no-invert"
      data-pfp-no-invert="true"
      className={`${sizeClass} rounded-full overflow-hidden border-2 border-primary/40 bg-primary/15 text-primary flex items-center justify-center shrink-0`}
      data-avatar-type="gender-head"
      data-avatar-gender={variant}
    >
      {variant === 'female' ? (
        <svg viewBox="0 0 64 64" className="w-[78%] h-[78%]" aria-hidden="true">
          {/* Hair framing */}
          <path
            d="M16 30c0-11 7-19 16-19s16 8 16 19v12c0 3-2 5-5 5H21c-3 0-5-2-5-5V30z"
            fill="currentColor"
            opacity="0.35"
          />
          {/* Face */}
          <circle cx="32" cy="27" r="10.5" fill="currentColor" />
          {/* Top hair arch */}
          <path
            d="M21 25c2-7 10-9 17-7 3 1 5 4 5 7-4-2-7-4-11-4-4 0-8 2-11 4z"
            fill="currentColor"
            opacity="0.9"
          />
          {/* Shoulders */}
          <path
            d="M14 55c1.5-9 8.5-13.5 18-13.5S48.5 46 50 55"
            fill="currentColor"
            opacity="0.9"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" className="w-[78%] h-[78%]" aria-hidden="true">
          {/* Male hair crest */}
          <path
            d="M21 23c1.5-7.5 6.5-11 12-11 5.5 0 10.5 3.5 11 10.5-3.5-2.5-7-3.5-11.5-3.5-4.5 0-8 1.5-11.5 4z"
            fill="currentColor"
            opacity="0.55"
          />
          {/* Head */}
          <circle cx="32" cy="26" r="10.5" fill="currentColor" />
          {/* Shoulders */}
          <path
            d="M13 55c2-9.5 9.5-14 19-14s17 4.5 19 14"
            fill="currentColor"
            opacity="0.92"
          />
        </svg>
      )}
    </div>
  );
}

