import { useState } from 'react'
import { imageUrl } from '../../lib/api'
import { cn } from '../../lib/cn'

/** Category avatar/thumbnail with an emoji fallback when no photo is uploaded. */
export function CategoryThumb({
  imageId,
  icon,
  alt,
  className,
  emojiClassName,
}: {
  imageId?: string
  icon: string
  alt?: string
  className?: string
  emojiClassName?: string
}) {
  const [failed, setFailed] = useState<string | null>(null)
  const src = imageUrl(imageId, 'thumb')
  const showImage = Boolean(src) && failed !== imageId

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden',
        className,
      )}
    >
      {showImage ? (
        <img
          src={src ?? undefined}
          alt={alt ?? ''}
          loading="lazy"
          onError={() => setFailed(imageId ?? null)}
          className="size-full object-cover"
        />
      ) : (
        <span className={cn('drop-shadow-sm', emojiClassName)}>{icon}</span>
      )}
    </span>
  )
}
