type ClassValue = string | false | null | undefined

/** Tiny classnames helper — keeps JSX readable without pulling in clsx. */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ')
}
