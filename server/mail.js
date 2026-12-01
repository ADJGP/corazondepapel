/**
 * Correos de la tienda: el QR cuando se valida el pago y el aviso de comprobante nuevo
 * para el administrador.
 *
 * Dos transportes, en este orden:
 * 1. Gmail (SMTP con contraseña de aplicación) si existen `GMAIL_USER` y
 *    `GMAIL_APP_PASSWORD`. Sirve para enviar a cualquier cliente sin dominio propio.
 * 2. Resend (https://resend.com) por `fetch` si solo está `RESEND_API_KEY`.
 *
 * Si no hay transporte configurado, el envío se omite y queda registrado en el log:
 * el regalo se aprueba igual y el QR aparece en la cartera de la cuenta.
 */

import nodemailer from 'nodemailer'

const RESEND_URL = 'https://api.resend.com/emails'

let smtpTransport = null

function smtpConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD)
}

function getSmtpTransport() {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        // Google muestra la contraseña de aplicación en grupos de 4: quitamos espacios.
        pass: String(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, ''),
      },
    })
  }
  return smtpTransport
}

/** Remitente para SMTP: el de `MAIL_FROM`, salvo que sea el de pruebas de Resend. */
function smtpFrom() {
  const configured = process.env.MAIL_FROM || ''
  if (configured && !/resend\.dev/i.test(configured)) return configured
  return `Corazón de Papel <${process.env.GMAIL_USER}>`
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function mailConfigured() {
  return smtpConfigured() || Boolean(process.env.RESEND_API_KEY)
}

/** Envía un correo y devuelve un resultado sin lanzar errores. */
async function deliver({ to, subject, html, attachments = [] }) {
  if (smtpConfigured()) {
    try {
      await getSmtpTransport().sendMail({
        from: smtpFrom(),
        to,
        subject,
        html,
        attachments: attachments.map((file) => ({
          filename: file.filename,
          content: Buffer.from(file.content, 'base64'),
          contentType: file.content_type,
          cid: file.content_id,
        })),
      })
      return { sent: true }
    } catch (err) {
      return { sent: false, reason: 'smtp', detail: String(err.message).slice(0, 300) }
    }
  }

  const from = process.env.MAIL_FROM || 'Corazón de Papel <onboarding@resend.dev>'
  try {
    const res = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, html, attachments }),
    })
    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      return { sent: false, reason: `resend_${res.status}`, detail: detail.slice(0, 300) }
    }

    return { sent: true }
  } catch (err) {
    return { sent: false, reason: 'network', detail: err.message }
  }
}

export async function sendGiftQrEmail({ to, gift, url, qrPng }) {
  if (!mailConfigured()) {
    return { sent: false, reason: 'missing_key' }
  }
  if (!to) return { sent: false, reason: 'missing_email' }

  const name = escapeHtml(gift.to || 'tu regalo')
  const fromName = escapeHtml(gift.from || '')
  const link = escapeHtml(url)
  const filename = `qr-regalo-${gift.id}.png`

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;background:#fbf8f4;font-family:Helvetica,Arial,sans-serif;color:#221a17">
    <div style="max-width:520px;margin:0 auto;padding:32px 24px">
      <p style="font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#8b7b72;margin:0 0 8px">
        Corazón de Papel
      </p>
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;margin:0 0 16px">
        El regalo para ${name} ya está listo
      </h1>
      <p style="line-height:1.65;color:#5f5148;margin:0 0 20px">
        Validamos tu pago. Escanea este código o comparte el enlace: se abre en cualquier
        celular, sin instalar nada.
      </p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
        style="background:#fbf8f4;border:1px solid #e7ddd3;border-radius:18px;margin:0 0 24px">
        <tr>
          <td align="center" style="padding:24px 20px 22px">
            <p style="margin:0 0 6px;font-family:Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#97404c">
              Corazón de Papel
            </p>
            <p style="margin:0 0 2px;font-family:Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#8b7b72">
              Para
            </p>
            <p style="margin:0 0 2px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.2;color:#221a17">
              ${name}
            </p>
            ${
              fromName
                ? `<p style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:14px;color:#8b7b72">de ${fromName}</p>`
                : '<p style="margin:0 0 16px;line-height:0">&nbsp;</p>'
            }
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"
              style="background:#ffffff;border:1px solid #e7ddd3;border-radius:14px">
              <tr>
                <td style="padding:10px">
                  <img src="cid:${filename}" alt="Código QR del regalo" width="220" height="220"
                    style="display:block;border:0" />
                </td>
              </tr>
            </table>
            <p style="margin:16px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:9px;letter-spacing:2.4px;text-transform:uppercase;color:#97404c">
              Escanea y abre tu regalo
            </p>
          </td>
        </tr>
      </table>
      <p style="text-align:center;margin:0 0 28px">
        <a href="${link}" style="display:inline-block;background:#221a17;color:#fdfaf6;text-decoration:none;padding:14px 22px;border-radius:999px;font-size:14px">
          Abrir el regalo
        </a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#5f5148;margin:0 0 8px">
        Enlace: <a href="${link}" style="color:#97404c">${link}</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#8b7b72;margin:24px 0 0">
        También puedes verlo, descargar el QR y editarlo desde tu cartera de regalos.
      </p>
    </div>
  </body>
</html>`

  return deliver({
    to,
    subject: `Tu regalo para ${gift.to || 'alguien especial'} está listo ✦`,
    html,
    attachments: qrPng
      ? [
          {
            filename,
            content: qrPng.toString('base64'),
            content_type: 'image/png',
            content_id: filename,
          },
        ]
      : [],
  })
}

/** Avisa al administrador de un comprobante nuevo, con enlace al panel y al capture. */
export async function sendNewPaymentEmail({ to, gift, proofUrl, adminUrl }) {
  if (!mailConfigured()) return { sent: false, reason: 'missing_key' }
  if (!to) return { sent: false, reason: 'missing_email' }

  const name = escapeHtml(gift.to || 'un regalo')
  const fromName = escapeHtml(gift.from || '')
  const email = escapeHtml(gift.email || '')
  const method =
    gift.payment?.method === 'pago_movil' ? 'Pago Móvil' : 'Binance Pay'
  const reference = escapeHtml(gift.payment?.reference || '')
  const proof = escapeHtml(proofUrl || '')
  const panel = escapeHtml(adminUrl || '')

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;background:#fbf8f4;font-family:Helvetica,Arial,sans-serif;color:#221a17">
    <div style="max-width:520px;margin:0 auto;padding:32px 24px">
      <p style="font-size:11px;letter-spacing:0.28em;text-transform:uppercase;color:#8b7b72;margin:0 0 8px">
        Corazón de Papel · Panel
      </p>
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:0 0 16px">
        Nuevo comprobante por validar
      </h1>
      <p style="line-height:1.65;color:#5f5148;margin:0 0 18px">
        Regalo para <strong style="color:#221a17">${name}</strong>${
          fromName ? ` de ${fromName}` : ''
        }, pagado con ${method}.
      </p>
      <table style="width:100%;font-size:13px;color:#5f5148;border-collapse:collapse;margin:0 0 20px">
        <tr><td style="padding:4px 0">Cuenta</td><td style="padding:4px 0;text-align:right">${email}</td></tr>
        <tr><td style="padding:4px 0">Método</td><td style="padding:4px 0;text-align:right">${method}</td></tr>
        ${
          reference
            ? `<tr><td style="padding:4px 0">Referencia</td><td style="padding:4px 0;text-align:right">${reference}</td></tr>`
            : ''
        }
      </table>
      <p style="text-align:center;margin:0 0 20px">
        <a href="${proof}" style="display:inline-block">
          <img src="${proof}" alt="Comprobante de pago" width="260"
            style="border-radius:12px;border:1px solid #e7ddd3;background:#fff" />
        </a>
      </p>
      <p style="text-align:center;margin:0 0 24px">
        <a href="${panel}" style="display:inline-block;background:#221a17;color:#fdfaf6;text-decoration:none;padding:14px 22px;border-radius:999px;font-size:14px">
          Abrir panel de validación
        </a>
      </p>
      <p style="font-size:12px;line-height:1.6;color:#8b7b72;margin:0">
        El regalo sigue bloqueado hasta que apruebes el pago desde /admin.
      </p>
    </div>
  </body>
</html>`

  return deliver({
    to,
    subject: `Nuevo comprobante: regalo para ${gift.to || 'alguien'} · ${method}`,
    html,
  })
}
