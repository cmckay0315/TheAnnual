import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMoney(amount: number): string {
  const abs = Math.abs(amount)
  const formatted = abs.toFixed(2).replace(/\.00$/, '')
  return amount >= 0 ? `+$${formatted}` : `-$${formatted}`
}

export function formatMoneyAbs(amount: number): string {
  return `$${Math.abs(amount).toFixed(2).replace(/\.00$/, '')}`
}
