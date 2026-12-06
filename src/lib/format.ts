const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
})

export function formatIDR(value: number): string {
  const rounded = Math.round(value)
  return `${rounded < 0 ? '-' : ''}Rp ${numberFormatter.format(Math.abs(rounded))}`
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Math.round(value))
}

export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000_000)
    return `${(value / 1_000_000_000).toFixed(1)} M`
  if (Math.abs(value) >= 1_000_000)
    return `${(value / 1_000_000).toFixed(1)} jt`
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)} rb`
  return String(value)
}

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDate(value: string | Date): string {
  return dateFormatter.format(
    typeof value === 'string' ? new Date(value) : value,
  )
}

export function formatTime(value: string | Date): string {
  return timeFormatter.format(
    typeof value === 'string' ? new Date(value) : value,
  )
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(
    typeof value === 'string' ? new Date(value) : value,
  )
}

export function formatLongDate(value: string | Date = new Date()): string {
  return longDateFormatter.format(
    typeof value === 'string' ? new Date(value) : value,
  )
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
