import { useState } from 'react'
import { imageUrl } from '../../lib/api'
import { cn } from '../../lib/cn'

/** Renders the server-stored product thumbnail with an emoji fallback. */
export function ProductThumb({
  imageId,
  emoji,
  alt,
  className,
  emojiClassName,
}: {
  imageId?: string
  emoji: string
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
        'grid place-items-center overflow-hidden bg-gradient-to-br from-orange-50 to-amber-100',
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
        <span className={cn('drop-shadow-sm', emojiClassName)}>{emoji}</span>
      )}
    </span>
  )
}
