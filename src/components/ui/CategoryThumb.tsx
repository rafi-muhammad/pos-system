import { useState } from 'react'
import { imageUrl } from '../../lib/api'
import { cn } from '../../lib/cn'

/** Category image thumbnail. Renders nothing when the category has no photo. */
export function CategoryThumb({
  imageId,
  alt,
  className,
}: {
  imageId?: string
  alt?: string
  className?: string
}) {
  const [failed, setFailed] = useState<string | null>(null)
  const src = imageUrl(imageId, 'thumb')
  if (!src || failed === imageId) return null

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden',
        className,
      )}
    >
      <img
        src={src}
        alt={alt ?? ''}
        loading="lazy"
        onError={() => setFailed(imageId ?? null)}
        className="size-full object-cover"
      />
    </span>
  )
}
