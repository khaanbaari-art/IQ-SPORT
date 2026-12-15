import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabase = url && publishableKey
  ? createClient(url, publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null

export function normalizeAfghanPhone(input: string) {
  const digits = input.replace(/[^0-9]/g, '')
  if (digits.startsWith('0093')) return `+${digits.slice(2)}`
  if (digits.startsWith('93')) return `+${digits}`
  if (digits.startsWith('0')) return `+93${digits.slice(1)}`
  return `+93${digits}`
}
