/**
 * Marco del QR con la estética de la plantilla del regalo: papel crema, doble
 * línea fina, ornamento de corazón y los nombres. Se genera como SVG para que
 * se vea nítido en pantalla, al imprimir y en cualquier tamaño.
 */

import QRCode from 'qrcode'

const COLORS = {
  paper: '#fbf8f4',
  ink: '#221a17',
  muted: '#8b7b72',
  rose: '#97404c',
  line: '#e7ddd3',
  white: '#ffffff',
}

const WIDTH = 720
const HEIGHT = 960
const PANEL = { x: 108, y: 292, size: 504 }
const QR_SIZE = 444
const QR_QUIET = 4
const HEART =
  'M12 21s-7.2-4.5-9.4-9A5.4 5.4 0 0 1 12 6.4 5.4 5.4 0 0 1 21.4 12C19.2 16.5 12 21 12 21Z'

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** Ancho aproximado de un texto sin medir fuentes en el servidor. */
function estimateWidth(text, fontSize, serif = false) {
  return [...String(text)].length * fontSize * (serif ? 0.56 : 0.6)
}

/** Ajusta el tamaño y, si hace falta, recorta para que quepa en una línea. */
function fitText(text, { maxWidth, start, min, serif = false }) {
  let value = String(text || '').trim()
  if (!value) return { value, size: start }
  let size = start
  while (size > min && estimateWidth(value, size, serif) > maxWidth) size -= 0.5
  if (estimateWidth(value, size, serif) > maxWidth) {
    const maxChars = Math.max(4, Math.floor(maxWidth / (size * (serif ? 0.56 : 0.6))) - 1)
    value = `${[...value].slice(0, maxChars).join('').trimEnd()}…`
  }
  return { value, size }
}

function qrPath(url) {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const size = qr.modules.size
  const unit = QR_SIZE / (size + QR_QUIET * 2)
  const originX = PANEL.x + (PANEL.size - QR_SIZE) / 2 + QR_QUIET * unit
  const originY = PANEL.y + (PANEL.size - QR_SIZE) / 2 + QR_QUIET * unit

  let path = ''
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!qr.modules.data[row * size + column]) continue
      const x = (originX + column * unit).toFixed(2)
      const y = (originY + row * unit).toFixed(2)
      const side = unit.toFixed(2)
      path += `M${x} ${y}h${side}v${side}h-${side}z`
    }
  }
  return path
}

/** Tarjeta vertical con el QR en el centro y los nombres del regalo. */
export function renderGiftQrSvg({ gift, url }) {
  const recipient = fitText(gift.to || 'tu regalo', {
    maxWidth: 580,
    start: 46,
    min: 26,
    serif: true,
  })
  const sender = fitText(gift.from ? `de ${gift.from}` : '', {
    maxWidth: 560,
    start: 21,
    min: 15,
    serif: true,
  })
  const link = fitText(url, { maxWidth: 560, start: 12, min: 9 })

  const name = escapeXml(recipient.value)
  const from = escapeXml(sender.value)
  const footer = escapeXml(link.value)
  const label = escapeXml(`Código QR del regalo para ${gift.to || 'alguien especial'}`)

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${COLORS.paper}"/>
  <rect x="24" y="24" width="${WIDTH - 48}" height="${HEIGHT - 48}" rx="22" fill="none" stroke="${COLORS.line}" stroke-width="1.5"/>
  <rect x="40" y="40" width="${WIDTH - 80}" height="${HEIGHT - 80}" rx="14" fill="none" stroke="${COLORS.rose}" stroke-opacity="0.3"/>

  <text x="360" y="96" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="12" letter-spacing="3.4" fill="${COLORS.rose}">CORAZÓN DE PAPEL</text>
  <g stroke="${COLORS.line}" stroke-width="1">
    <line x1="238" y1="124" x2="326" y2="124"/>
    <line x1="394" y1="124" x2="482" y2="124"/>
  </g>
  <g transform="translate(342 106) scale(1.5)">
    <path d="${HEART}" fill="${COLORS.rose}" opacity="0.9"/>
  </g>

  <text x="360" y="176" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="11" letter-spacing="3" fill="${COLORS.muted}">PARA</text>
  <text x="360" y="224" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${recipient.size}" fill="${COLORS.ink}">${name}</text>
  ${
    from
      ? `<text x="360" y="258" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="${sender.size}" fill="${COLORS.muted}">${from}</text>`
      : ''
  }

  <rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.size}" height="${PANEL.size}" rx="18" fill="${COLORS.white}" stroke="${COLORS.line}"/>
  <path d="${qrPath(url)}" fill="${COLORS.ink}"/>

  <text x="360" y="842" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="10.5" letter-spacing="2.6" fill="${COLORS.rose}">ESCANEA Y ABRE TU REGALO</text>
  <text x="360" y="870" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${link.size}" fill="${COLORS.muted}">${footer}</text>
</svg>
`
}
