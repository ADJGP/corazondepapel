import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import multer from 'multer'
import QRCode from 'qrcode'
import { fileURLToPath } from 'node:url'

import {
  PAYMENT_METHODS,
  SESSION_DAYS,
  authenticate,
  createAccount,
  createPaidGift,
  createSession,
  destroySession,
  getGift,
  getSessionAccount,
  listGiftsByAccount,
  listPayments,
  markQrSent,
  normalizeEmail,
  normalizeProof,
  publicGift,
  safeEqual,
  setGiftStatus,
  updateGift,
} from './store.js'
import { mailConfigured, sendGiftQrEmail, sendNewPaymentEmail } from './mail.js'
import { cardFilename, renderGiftCardPdf } from './card.js'
import { renderGiftQrSvg } from './qr.js'
import { imagesConfigured, uploadImage } from './cloudinary.js'
import { databaseConfigured } from './supabase.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const uploadsDir = path.join(here, 'uploads')
fs.mkdirSync(uploadsDir, { recursive: true })

const isProd = process.env.NODE_ENV === 'production'
// En producción escuchamos en 8080 por defecto (el puerto que espera fly.toml),
// aunque Fly no inyecte PORT. En desarrollo usamos el 5173 de Vite.
const PORT = Number(process.env.PORT || (isProd ? 8080 : 5173))
const HOST = process.env.HOST || '0.0.0.0'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

/* ---------- subida de fotos y comprobantes (Cloudinary) ---------- */

const allowedTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!allowedTypes.has(file.mimetype)) {
      cb(new Error('Formato no permitido. Usa JPG, PNG, WEBP, AVIF o GIF.'))
      return
    }
    cb(null, true)
  },
})

app.post('/api/upload', (req, res) => {
  upload.single('photo')(req, res, async (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'La foto supera los 8 MB.'
          : err.message || 'No se pudo subir la foto.'
      res.status(400).json({ error: message })
      return
    }
    if (!req.file) {
      res.status(400).json({ error: 'No se recibió ninguna foto.' })
      return
    }
    try {
      const image = await uploadImage(req.file.buffer, { folder: 'corazon-de-papel' })
      res.json({ url: image.url, publicId: image.publicId })
    } catch (uploadError) {
      console.error('✦ Error subiendo a Cloudinary:', uploadError.message)
      res
        .status(uploadError.status || 502)
        .json({ error: uploadError.message || 'No se pudo subir la foto.' })
    }
  })
})

/* ---------- utilidades ---------- */

function resolveBaseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '')
  const origin = req.get('origin')
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, '')
  const proto = req.get('x-forwarded-proto') || req.protocol
  return `${proto}://${req.get('host')}`
}

function giftUrl(req, id) {
  return `${resolveBaseUrl(req)}/g/${id}`
}

/** Avisa al administrador de que hay un comprobante esperando validación. */
function notifyAdminOfPayment(req, gift) {
  const to = normalizeEmail(process.env.ADMIN_EMAIL)
  if (!to) {
    console.log(
      `✦ Comprobante pendiente (${gift.id}) para ${gift.to}. Define ADMIN_EMAIL para recibir el aviso.`,
    )
    return
  }
  const base = resolveBaseUrl(req)
  sendNewPaymentEmail({
    to,
    gift,
    proofUrl: `${base}${gift.payment.proof}`,
    adminUrl: `${base}/admin`,
  })
    .then((result) => {
      if (result.sent) {
        console.log(`✦ Aviso de comprobante enviado a ${to}.`)
      } else {
        console.warn(`✦ Aviso de comprobante no enviado (${result.reason}).`)
      }
    })
    .catch((err) => console.error('✦ Error avisando al administrador:', err))
}

const COOKIE = 'corazon_sid'

function readCookie(req, name) {
  const header = req.get('cookie') || ''
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return ''
}

function currentAccount(req) {
  return getSessionAccount(readCookie(req, COOKIE))
}

async function startSession(req, res, accountId) {
  const sid = await createSession(accountId)
  res.cookie(COOKIE, sid, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    secure: req.secure || req.get('x-forwarded-proto') === 'https',
  })
}

function adminTokenFrom(req) {
  return String(req.get('x-admin-token') || req.query.token || req.body?.token || '')
}

function requireAdmin(req, res) {
  if (!process.env.ADMIN_TOKEN) {
    res.status(503).json({
      error: 'El panel está desactivado: define la variable ADMIN_TOKEN en el servidor.',
    })
    return false
  }
  if (!safeEqual(adminTokenFrom(req), process.env.ADMIN_TOKEN)) {
    res.status(403).json({ error: 'Clave de administración incorrecta.' })
    return false
  }
  return true
}

/* ---------- opciones de pago ---------- */

app.get('/api/payment-info', (_req, res) => {
  res.json({
    price: {
      label: process.env.PRICE_LABEL || '5 USD',
      note:
        process.env.PRICE_NOTE ||
        'Un pago único por regalo. Incluye el QR, la página y las ediciones que quieras.',
    },
    binance: {
      pay_id: process.env.BINANCE_PAY_ID || 'gonzalezalexis034@gmail.com',
      holder: process.env.BINANCE_PAY_NAME || '',
    },
    pagoMovil: {
      bank: process.env.PAGO_MOVIL_BANK || 'Banco Mercantil 0105',
      phone: process.env.PAGO_MOVIL_PHONE || '04165469068',
      id: process.env.PAGO_MOVIL_ID || 'V-23520344',
      holder: process.env.PAGO_MOVIL_HOLDER || '',
      amount: process.env.PAGO_MOVIL_AMOUNT || '',
    },
  })
})

/* ---------- regalos ---------- */

app.get('/api/gifts/:id', async (req, res) => {
  const gift = await getGift(req.params.id)
  if (!gift) {
    res.status(404).json({ error: 'Este regalo no existe o fue eliminado.' })
    return
  }
  const token = String(req.query.t || req.get('x-edit-token') || '')
  const isOwner = token && safeEqual(token, gift.token)
  if (gift.status !== 'approved' && !isOwner) {
    res.status(409).json({
      status: gift.status,
      error:
        gift.status === 'rejected'
          ? 'No pudimos validar el pago de este regalo.'
          : 'Este regalo se abrirá cuando se confirme el pago.',
    })
    return
  }
  res.json({ gift: publicGift(gift), url: giftUrl(req, gift.id) })
})

/** Crea el regalo solo cuando llega el comprobante de pago. */
app.post('/api/checkout', async (req, res) => {
  const body = req.body || {}
  const email = normalizeEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  const payment = body.payment || {}
  const method = PAYMENT_METHODS.includes(payment.method) ? payment.method : ''
  const proof = normalizeProof(payment.proof)
  const reference = String(payment.reference || '').trim().slice(0, 40)

  if (!email) {
    res.status(400).json({ error: 'Escribe un correo válido: ahí te enviaremos el QR.' })
    return
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' })
    return
  }
  if (!method) {
    res.status(400).json({ error: 'Elige Binance Pay o Pago Móvil.' })
    return
  }
  if (!proof) {
    res.status(400).json({ error: 'Adjunta el capture del comprobante de pago.' })
    return
  }
  if (method === 'pago_movil' && reference.length < 4) {
    res.status(400).json({ error: 'Escribe el número de referencia del Pago Móvil.' })
    return
  }
  if (payment.reference !== undefined && method === 'binance' && reference.length > 40) {
    res.status(400).json({ error: 'La referencia es demasiado larga.' })
    return
  }

  let account = await authenticate(email, password)
  if (!account) {
    try {
      account = await createAccount(email, password)
    } catch (err) {
      res.status(400).json({ error: err.message })
      return
    }
  }
  if (!account) {
    res.status(409).json({
      code: 'account_exists',
      error:
        'Ese correo ya tiene una cuenta. Escribe la contraseña que usaste la primera vez.',
    })
    return
  }

  let gift
  try {
    gift = await createPaidGift(body.gift, {
      accountId: account.id,
      email: account.email,
      payment: { method, reference, proof },
    })
  } catch (err) {
    res.status(400).json({ error: err.message })
    return
  }

  await startSession(req, res, account.id)
  notifyAdminOfPayment(req, gift)
  res.status(201).json({
    gift: {
      id: gift.id,
      to: gift.to,
      kind: gift.kind,
      status: gift.status,
      email: gift.email,
      createdAt: gift.createdAt,
    },
    editToken: gift.token,
    url: giftUrl(req, gift.id),
    walletUrl: `${resolveBaseUrl(req)}/cartera`,
    emailConfigured: mailConfigured(),
  })
})

app.put('/api/gifts/:id', async (req, res) => {
  const token = req.get('x-edit-token') || req.body?.editToken
  const result = await updateGift(req.params.id, token, req.body)
  if (result.error === 'notfound') {
    res.status(404).json({ error: 'Este regalo no existe o fue eliminado.' })
    return
  }
  if (result.error === 'forbidden') {
    res.status(403).json({ error: 'El enlace de edición no es válido.' })
    return
  }
  res.json({ gift: publicGift(result.gift), url: giftUrl(req, result.gift.id) })
})

app.get('/api/gifts/:id/qr', async (req, res) => {
  const gift = await getGift(req.params.id)
  if (!gift) {
    res.status(404).json({ error: 'Este regalo no existe o fue eliminado.' })
    return
  }
  const token = String(req.query.t || req.get('x-edit-token') || '')
  const isOwner = token && safeEqual(token, gift.token)
  if (gift.status !== 'approved' && !isOwner) {
    res.status(409).json({ error: 'El código QR estará disponible al validar el pago.' })
    return
  }
  const format = req.query.format === 'svg' ? 'svg' : 'png'
  res.set('Cache-Control', 'public, max-age=3600')
  const url = giftUrl(req, gift.id)
  try {
    if (req.query.frame === '1') {
      res.type('image/svg+xml').send(renderGiftQrSvg({ gift, url }))
      return
    }
    if (format === 'svg') {
      const svg = await QRCode.toString(url, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#1c1917', light: '#ffffff' },
      })
      res.type('image/svg+xml').send(svg)
      return
    }
    const png = await QRCode.toBuffer(url, {
      type: 'png',
      width: 1200,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1c1917', light: '#ffffff' },
    })
    res.type('image/png').send(png)
  } catch {
    res.status(500).json({ error: 'No se pudo generar el código QR.' })
  }
})

app.get('/api/gifts/:id/card.pdf', async (req, res) => {
  const gift = await getGift(req.params.id)
  if (!gift) {
    res.status(404).json({ error: 'Este regalo no existe o fue eliminado.' })
    return
  }
  const token = String(req.query.t || req.get('x-edit-token') || '')
  const isOwner = token && safeEqual(token, gift.token)
  if (gift.status !== 'approved' && !isOwner) {
    res.status(409).json({ error: 'La tarjeta estará disponible al validar el pago.' })
    return
  }
  try {
    const url = giftUrl(req, gift.id)
    const qrPng = await QRCode.toBuffer(url, {
      type: 'png',
      width: 900,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1c1917', light: '#ffffff' },
    })
    const pdf = await renderGiftCardPdf({ gift, url, qrPng })
    res.set('Cache-Control', 'no-store')
    res.set('Content-Disposition', `attachment; filename="${cardFilename(gift)}"`)
    res.type('application/pdf').send(pdf)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'No se pudo generar la tarjeta.' })
  }
})

app.get('/api/qr', async (req, res) => {
  const text = String(req.query.text || '').slice(0, 800)
  if (!text) {
    res.status(400).json({ error: 'Falta el texto del QR.' })
    return
  }
  try {
    const png = await QRCode.toBuffer(text, {
      type: 'png',
      width: Number(req.query.size) || 600,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1c1917', light: '#ffffff' },
    })
    res.type('image/png').send(png)
  } catch {
    res.status(500).json({ error: 'No se pudo generar el código QR.' })
  }
})

/* ---------- cuenta y cartera ---------- */

function walletGift(req, gift) {
  return {
    id: gift.id,
    to: gift.to,
    from: gift.from,
    kind: gift.kind,
    theme: gift.theme,
    template: gift.template,
    status: gift.status,
    createdAt: gift.createdAt,
    url: giftUrl(req, gift.id),
    editToken: gift.token,
    qrSentAt: gift.qrSentAt || null,
    payment: gift.payment
      ? {
          method: gift.payment.method,
          reference: gift.payment.reference,
          submittedAt: gift.payment.submittedAt,
          reviewedAt: gift.payment.reviewedAt,
          note: gift.payment.note,
        }
      : null,
  }
}

app.get('/api/cartera', async (req, res) => {
  const account = await currentAccount(req)
  if (!account) {
    res.status(401).json({ error: 'Inicia sesión para ver tu cartera.' })
    return
  }
  const gifts = await listGiftsByAccount(account.id)
  res.json({
    account: { email: account.email },
    gifts: gifts.map((gift) => walletGift(req, gift)),
  })
})

app.post('/api/session', async (req, res) => {
  const account = await authenticate(req.body?.email, req.body?.password)
  if (!account) {
    res.status(401).json({ error: 'Correo o contraseña incorrectos.' })
    return
  }
  await startSession(req, res, account.id)
  res.json({ account: { email: account.email } })
})

app.delete('/api/session', async (req, res) => {
  await destroySession(readCookie(req, COOKIE))
  res.clearCookie(COOKIE, { path: '/' })
  res.json({ ok: true })
})

/* ---------- validación de pagos ---------- */

app.get('/api/admin/payments', async (req, res) => {
  if (!requireAdmin(req, res)) return
  const payments = await listPayments()
  res.json({
    payments: payments.map((gift) => ({
      ...walletGift(req, gift),
      email: gift.email,
      proof: gift.payment.proof,
      headline: gift.headline,
    })),
    mailConfigured: mailConfigured(),
  })
})

app.post('/api/admin/payments/:id/approve', async (req, res) => {
  if (!requireAdmin(req, res)) return
  const gift = await getGift(req.params.id)
  if (!gift) {
    res.status(404).json({ error: 'Ese regalo no existe.' })
    return
  }
  const updated = await setGiftStatus(gift.id, 'approved', req.body?.note)
  let mail = { sent: false, reason: 'missing_email' }
  try {
    const url = giftUrl(req, updated.id)
    const qrPng = await QRCode.toBuffer(url, {
      type: 'png',
      width: 900,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1c1917', light: '#ffffff' },
    })
    mail = await sendGiftQrEmail({ to: updated.email, gift: updated, url, qrPng })
    if (mail.sent) {
      console.log(`✦ QR de ${updated.id} enviado a ${updated.email}.`)
      await markQrSent(updated.id)
    } else {
      console.warn(
        `✦ QR de ${updated.id} no enviado (${mail.reason})${mail.detail ? `: ${mail.detail}` : ''}`,
      )
    }
  } catch (err) {
    mail = { sent: false, reason: 'error', detail: err.message }
    console.error(`✦ Error enviando el QR de ${updated.id}:`, err)
  }
  res.json({
    gift: walletGift(req, await getGift(updated.id)),
    emailed: mail.sent,
    mailReason: mail.sent ? null : mail.reason,
  })
})

app.post('/api/admin/payments/:id/reject', async (req, res) => {
  if (!requireAdmin(req, res)) return
  const gift = await getGift(req.params.id)
  if (!gift) {
    res.status(404).json({ error: 'Ese regalo no existe.' })
    return
  }
  const updated = await setGiftStatus(gift.id, 'rejected', req.body?.note)
  res.json({ gift: walletGift(req, updated) })
})

/* ---------- estáticos ---------- */

app.use('/uploads', express.static(uploadsDir, { maxAge: '30d', index: false }))
app.use(express.static(path.join(root, 'public'), { index: false }))

/* ---------- frontend ---------- */

if (isProd) {
  const dist = path.join(root, 'dist')
  app.use(express.static(dist, { index: false }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(dist, 'index.html'))
  })
} else {
  const { createServer } = await import('vite')
  const vite = await createServer({
    root,
    server: { middlewareMode: true, allowedHosts: ['.trycloudflare.com'] },
    appType: 'spa',
  })
  app.use(vite.middlewares)
}

app.use((err, _req, res, _next) => {
  console.error(err)
  res
    .status(err.status || 500)
    .json({ error: err.status ? err.message : 'Algo salió mal. Inténtalo de nuevo.' })
})

app.listen(PORT, HOST, () => {
  console.log(`✦ Corazón de Papel escuchando en http://${HOST}:${PORT} (${isProd ? 'producción' : 'desarrollo'})`)
  if (!databaseConfigured()) {
    console.warn(
      '✦ Supabase sin configurar: define SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (ver .env.example).',
    )
  }
  if (!imagesConfigured()) {
    console.warn(
      '✦ Cloudinary sin configurar: define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET.',
    )
  }
})
