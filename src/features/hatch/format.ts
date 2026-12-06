import type { Fiat } from '@/features/hatch/storage'

export function formatPrice(usd: number | null | undefined, fiat: Fiat, usdPkr: number | null | undefined) {
  if (usd == null || !Number.isFinite(usd)) return '—'
  const value = fiat === 'pkr' ? usd * (usdPkr || 0) : usd
  if (fiat === 'pkr' && !usdPkr) return '—'
  const prefix = fiat === 'pkr' ? 'Rs ' : '$'
  const abs = Math.abs(value)
  if (abs >= 1000) return prefix + value.toLocaleString('en-US', { maximumFractionDigits: 0 })
  if (abs >= 1) return prefix + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (abs >= 0.01) return prefix + value.toFixed(4)
  return prefix + value.toPrecision(3)
}

export function formatCompact(usd: number | null | undefined) {
  if (usd == null || !Number.isFinite(usd)) return '—'
  const abs = Math.abs(usd)
  const sign = usd < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`
  if (abs >= 1) return `${sign}$${abs.toFixed(0)}`
  return `${sign}$${abs.toPrecision(2)}`
}

export function formatChange(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
}

export function formatAge(hours: number | null | undefined) {
  if (hours == null || !Number.isFinite(hours)) return '—'
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m old`
  if (hours < 48) return `${Math.round(hours)}h old`
  return `${Math.round(hours / 24)}d old`
}
