import crypto from 'node:crypto'

import { dbError, supabase } from './supabase.js'

/*
 * Persistencia en Supabase (Postgres). Las tablas viven en `supabase/schema.sql`.
 * Las funciones que tocan la base de datos son asíncronas: la API las espera con await.
 */

export const KINDS = ['romantic', 'birthday', 'christmas']
export const THEMES = [
  'blush',
  'midnight',
  'garden',
  'terciopelo',
  'amanecer',
  'fiesta',
  'navidad',
  'papa-noel',
  'nino-jesus',
  'cielo',
  'pastel',
  'confeti',
  'neon',
]
export const TEMPLATES = [
  'rubor',
  'medianoche',
  'jardin',
  'terciopelo',
  'amanecer',
  'fiesta',
  'cielo',
  'pastel',
  'confeti',
  'neon',
  'navidad',
  'papa-noel',
  'nino-jesus',
]
export const STATUSES = ['review', 'approved', 'rejected']
export const PAYMENT_METHODS = ['binance', 'pago_movil']
export const SESSION_DAYS = 30

const LIMITS = {
  to: 60,
  from: 60,
  headline: 120,
  message: 2500,
  date: 40,
  place: 80,
}

function cleanString(value, max) {
  if (typeof value !== 'string') return ''
  return value.replace(/\u0000/g, '').trim().slice(0, max)
}

/** Compara dos cadenas sin filtrar información por tiempo de ejecución. */
export function safeEqual(a = '', b = '') {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  if (left.length !== right.length) return false
  return crypto.timingSafeEqual(left, right)
}

/* ---------- regalos ---------- */

/** Acepta rutas locales antiguas (`/uploads/...`, `/demo/...`) y URLs https absolutas. */
function isImageReference(value) {
  if (typeof value !== 'string') return false
  if (/^\/(uploads|demo)\/[\w.-]+$/.test(value)) return true
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && value.length <= 600
  } catch {
    return false
  }
}

/** Normaliza y valida la entrada del formulario. Lanza un Error legible si es inválida. */
export function normalizeGift(input = {}) {
  const kind = KINDS.includes(input.kind) ? input.kind : 'romantic'
  const theme = THEMES.includes(input.theme) ? input.theme : null
  const template = TEMPLATES.includes(input.template) ? input.template : null
  const photos = Array.isArray(input.photos)
    ? input.photos
        .filter((p) => typeof p === 'string')
        .map((p) => p.trim())
        .filter(isImageReference)
        .slice(0, 12)
    : []

  const gift = {
    kind,
    theme: theme || defaultTheme(kind),
    template: template || defaultTemplate(kind),
    to: cleanString(input.to, LIMITS.to),
    from: cleanString(input.from, LIMITS.from),
    headline: cleanString(input.headline, LIMITS.headline),
    message: cleanString(input.message, LIMITS.message),
    date: /^\d{4}-\d{2}-\d{2}$/.test(input.date || '') ? input.date : '',
    place: cleanString(input.place, LIMITS.place),
    photos,
    music: normalizeYouTube(input.music),
  }

  if (!gift.to) throw new Error('Falta el nombre de quien recibe el regalo.')
  return gift
}

export function defaultTheme(kind) {
  return kind === 'birthday' ? 'fiesta' : kind === 'christmas' ? 'navidad' : 'blush'
}

export function defaultTemplate(kind) {
  return kind === 'birthday' ? 'fiesta' : kind === 'christmas' ? 'navidad' : 'rubor'
}

export function normalizeYouTube(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  const value = raw.trim()
  if (/^[\w-]{11}$/.test(value)) return value
  const match = value.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/,
  )
  return match ? match[1] : ''
}

export function normalizeEmail(raw) {
  if (typeof raw !== 'string') return ''
  const email = raw.trim().toLowerCase().slice(0, 120)
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : ''
}

/** El comprobante puede ser una URL de Cloudinary o una ruta local heredada. */
export function normalizeProof(raw) {
  if (typeof raw !== 'string') return ''
  const value = raw.trim()
  if (/^\/uploads\/[\w.-]+$/.test(value)) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && value.length <= 600 ? value : ''
  } catch {
    return ''
  }
}

/* ---------- conversión fila <-> objeto ---------- */

function giftFromRow(row) {
  if (!row) return null
  return {
    id: row.id,
    token: row.token,
    accountId: row.account_id,
    email: row.email,
    kind: row.kind,
    theme: row.theme,
    template: row.template,
    to: row.to_name,
    from: row.from_name || '',
    headline: row.headline || '',
    message: row.message || '',
    date: row.gift_date || '',
    place: row.place || '',
    photos: Array.isArray(row.photos) ? row.photos : [],
    music: row.music || '',
    status: row.status,
    payment: row.payment_method
      ? {
          method: row.payment_method,
          reference: row.payment_reference || '',
          proof: row.payment_proof,
          submittedAt: row.payment_submitted_at,
          reviewedAt: row.payment_reviewed_at,
          note: row.payment_note || '',
        }
      : null,
    qrSentAt: row.qr_sent_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function giftToRow(gift) {
  return {
    kind: gift.kind,
    theme: gift.theme,
    template: gift.template,
    to_name: gift.to,
    from_name: gift.from,
    headline: gift.headline,
    message: gift.message,
    gift_date: gift.date,
    place: gift.place,
    photos: gift.photos,
    music: gift.music,
  }
}

/** Crea el regalo ya asociado a un pago pendiente de validación. */
export async function createPaidGift(input, { accountId, email, payment }) {
  const gift = normalizeGift(input)
  const id = crypto.randomBytes(5).toString('base64url')
  const token = crypto.randomBytes(24).toString('base64url')
  const now = new Date().toISOString()

  const { data, error } = await supabase()
    .from('gifts')
    .insert({
      ...giftToRow(gift),
      id,
      token,
      account_id: accountId,
      email,
      status: 'review',
      payment_method: payment.method,
      payment_reference: payment.reference,
      payment_proof: payment.proof,
      payment_submitted_at: now,
      payment_reviewed_at: null,
      payment_note: '',
      qr_sent_at: null,
      created_at: now,
      updated_at: now,
    })
    .select('*')
    .single()

  if (error) throw dbError(error, 'No se pudo crear el regalo.')
  return giftFromRow(data)
}

export async function getGift(id) {
  if (!id) return null
  const { data, error } = await supabase()
    .from('gifts')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw dbError(error, 'No se pudo leer el regalo.')
  return giftFromRow(data)
}

/** Datos que ve la persona que abre el regalo (sin datos de cuenta ni de pago). */
export function publicGift(gift) {
  if (!gift) return null
  const { token, accountId, email, payment, qrSentAt, ...rest } = gift
  return rest
}

export async function updateGift(id, token, input) {
  const current = await getGift(id)
  if (!current) return { error: 'notfound' }
  if (!token || !safeEqual(token, current.token)) return { error: 'forbidden' }
  const gift = normalizeGift({ ...current, ...input })

  const { data, error } = await supabase()
    .from('gifts')
    .update({ ...giftToRow(gift), updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw dbError(error, 'No se pudo actualizar el regalo.')
  return { gift: giftFromRow(data) }
}

export async function setGiftStatus(id, status, note = '') {
  if (!STATUSES.includes(status)) return null
  const current = await getGift(id)
  if (!current) return null

  const now = new Date().toISOString()
  const { data, error } = await supabase()
    .from('gifts')
    .update({
      status,
      updated_at: now,
      payment_reviewed_at: now,
      payment_note: cleanString(note, 400),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw dbError(error, 'No se pudo cambiar el estado del regalo.')
  return giftFromRow(data)
}

export async function markQrSent(id) {
  const { data, error } = await supabase()
    .from('gifts')
    .update({ qr_sent_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .maybeSingle()
  if (error) throw dbError(error, 'No se pudo marcar el envío del QR.')
  return giftFromRow(data)
}

/** Todos los pagos, primero los que esperan validación y después los más recientes. */
export async function listPayments() {
  const { data, error } = await supabase()
    .from('gifts')
    .select('*')
    .not('payment_method', 'is', null)
    .order('created_at', { ascending: false })
  if (error) throw dbError(error, 'No se pudieron listar los pagos.')

  const weight = { review: 0, approved: 1, rejected: 2 }
  return (data || [])
    .map(giftFromRow)
    .sort((a, b) => {
      const byStatus = (weight[a.status] ?? 3) - (weight[b.status] ?? 3)
      if (byStatus !== 0) return byStatus
      return String(b.createdAt).localeCompare(String(a.createdAt))
    })
}

export async function listGiftsByAccount(accountId) {
  if (!accountId) return []
  const { data, error } = await supabase()
    .from('gifts')
    .select('*')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
  if (error) throw dbError(error, 'No se pudo leer la cartera.')
  return (data || []).map(giftFromRow)
}

/* ---------- cuentas ---------- */

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex')
}

function accountFromRow(row) {
  if (!row) return null
  return {
    id: row.id,
    email: row.email,
    salt: row.salt,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  }
}

function publicAccount(account) {
  if (!account) return null
  const { passwordHash, salt, ...rest } = account
  return rest
}

export async function findAccountByEmail(email) {
  const target = normalizeEmail(email)
  if (!target) return null
  const { data, error } = await supabase()
    .from('accounts')
    .select('*')
    .eq('email', target)
    .maybeSingle()
  if (error) throw dbError(error, 'No se pudo buscar la cuenta.')
  return accountFromRow(data)
}

export async function getAccount(id) {
  if (!id) return null
  const { data, error } = await supabase()
    .from('accounts')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) throw dbError(error, 'No se pudo leer la cuenta.')
  return accountFromRow(data)
}

/** Crea la cuenta. Si el correo ya existe, devuelve null. */
export async function createAccount(email, password) {
  const clean = normalizeEmail(email)
  if (!clean) throw new Error('El correo no es válido.')
  if (typeof password !== 'string' || password.length < 6) {
    throw new Error('La contraseña debe tener al menos 6 caracteres.')
  }
  const existing = await findAccountByEmail(clean)
  if (existing) return null

  const id = crypto.randomBytes(8).toString('base64url')
  const salt = crypto.randomBytes(16).toString('hex')
  const { data, error } = await supabase()
    .from('accounts')
    .insert({
      id,
      email: clean,
      salt,
      password_hash: hashPassword(password, salt),
      created_at: new Date().toISOString(),
    })
    .select('*')
    .single()

  // Dos checkouts simultáneos con el mismo correo: la restricción unique gana.
  if (error?.code === '23505') return null
  if (error) throw dbError(error, 'No se pudo crear la cuenta.')
  return accountFromRow(data)
}

export async function authenticate(email, password) {
  const account = await findAccountByEmail(email)
  if (!account || typeof password !== 'string') return null
  const hash = hashPassword(password, account.salt)
  return safeEqual(hash, account.passwordHash) ? account : null
}

export { publicAccount }

/* ---------- sesiones ---------- */

export async function createSession(accountId) {
  const sid = crypto.randomBytes(24).toString('base64url')
  const { error } = await supabase()
    .from('sessions')
    .insert({ sid, account_id: accountId, created_at: new Date().toISOString() })
  if (error) throw dbError(error, 'No se pudo iniciar la sesión.')
  return sid
}

export async function getSessionAccount(sid) {
  if (!sid) return null
  const { data, error } = await supabase()
    .from('sessions')
    .select('account_id, created_at')
    .eq('sid', sid)
    .maybeSingle()
  if (error) throw dbError(error, 'No se pudo leer la sesión.')
  if (!data) return null

  const age = Date.now() - new Date(data.created_at).getTime()
  if (age > SESSION_DAYS * 24 * 60 * 60 * 1000) {
    await destroySession(sid)
    return null
  }
  return getAccount(data.account_id)
}

export async function destroySession(sid) {
  if (!sid) return
  const { error } = await supabase().from('sessions').delete().eq('sid', sid)
  if (error) throw dbError(error, 'No se pudo cerrar la sesión.')
}
