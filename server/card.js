/**
 * Tarjeta imprimible en PDF: una tarjeta A6 horizontal centrada en una hoja A4, con
 * marcas de corte, los nombres, el mensaje y el QR del regalo en alta resolución.
 */

import PDFDocument from 'pdfkit'

const PT_PER_MM = 72 / 25.4
const PAGE = { width: 210 * PT_PER_MM, height: 297 * PT_PER_MM }
const CARD = { width: 148 * PT_PER_MM, height: 105 * PT_PER_MM }

const COLORS = {
  paper: '#fbf8f4',
  ink: '#221a17',
  muted: '#8b7b72',
  rose: '#97404c',
  line: '#e7ddd3',
  mark: '#c9beb4',
  white: '#ffffff',
}

const PADDING = 26
const QR_PANEL = 142
const QR_SIZE = 118

/** Nombre de archivo seguro en ASCII para la descarga. */
export function cardFilename(gift) {
  const slug = String(gift?.to || 'regalo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 40)
  return `tarjeta-${slug || 'regalo'}.pdf`
}

function line(doc, x1, y1, x2, y2) {
  doc.moveTo(x1, y1).lineTo(x2, y2).stroke()
}

/** Ajusta el tamaño de letra para que el texto quepa en una línea. */
function fitFontSize(doc, text, font, maxSize, minSize, width) {
  doc.font(font)
  let size = maxSize
  while (size > minSize && doc.fontSize(size).widthOfString(text) > width) {
    size -= 0.5
  }
  return size
}

function drawCutMarks(doc, x, y) {
  const gap = 4
  const length = 10
  doc.save().lineWidth(0.5).strokeColor(COLORS.mark)
  for (const edgeY of [y, y + CARD.height]) {
    line(doc, x - gap - length, edgeY, x - gap, edgeY)
    line(doc, x + CARD.width + gap, edgeY, x + CARD.width + gap + length, edgeY)
  }
  for (const edgeX of [x, x + CARD.width]) {
    line(doc, edgeX, y - gap - length, edgeX, y - gap)
    line(doc, edgeX, y + CARD.height + gap, edgeX, y + CARD.height + gap + length)
  }
  doc.restore()
}

function drawCard(doc, x, y, { gift, url, qrPng }) {
  doc.save()

  // Tarjeta con borde fino.
  doc
    .roundedRect(x, y, CARD.width, CARD.height, 6)
    .lineWidth(0.8)
    .fillAndStroke(COLORS.paper, COLORS.line)

  const leftX = x + PADDING
  const panelX = x + CARD.width - PADDING - QR_PANEL
  const leftWidth = panelX - 18 - leftX

  // Encabezado de marca.
  doc
    .font('Helvetica-Bold')
    .fontSize(7)
    .fillColor(COLORS.rose)
    .text('CORAZÓN DE PAPEL', leftX, y + 28, { characterSpacing: 2 })
  doc
    .moveTo(leftX, y + 44)
    .lineTo(leftX + 24, y + 44)
    .lineWidth(1)
    .strokeColor(COLORS.rose)
    .stroke()

  // Para quién es.
  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor(COLORS.muted)
    .text('PARA', leftX, y + 64, { characterSpacing: 1.4 })

  const name = String(gift.to || '')
  const nameSize = fitFontSize(doc, name, 'Times-Roman', 27, 14, leftWidth)
  doc
    .font('Times-Roman')
    .fontSize(nameSize)
    .fillColor(COLORS.ink)
    .text(name, leftX, y + 78, { width: leftWidth, height: 36, ellipsis: true })

  // De quién viene.
  if (gift.from) {
    doc
      .font('Times-Italic')
      .fontSize(11)
      .fillColor(COLORS.muted)
      .text(`de ${gift.from}`, leftX, y + 118, { width: leftWidth, height: 16, ellipsis: true })
  }

  // Mensaje corto, si lo hay.
  if (gift.headline) {
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.muted)
      .text(gift.headline, leftX, y + 144, {
        width: leftWidth,
        height: 40,
        lineGap: 2,
        ellipsis: true,
      })
  }

  // Pie: qué hacer con la tarjeta y el enlace.
  const footerY = y + CARD.height - 54
  doc
    .moveTo(leftX, footerY)
    .lineTo(leftX + leftWidth, footerY)
    .lineWidth(0.6)
    .strokeColor(COLORS.line)
    .stroke()
  doc
    .font('Helvetica-Bold')
    .fontSize(6.8)
    .fillColor(COLORS.rose)
    .text('ESCANEA Y ABRE TU REGALO', leftX, footerY + 10, { characterSpacing: 1.1 })
  doc
    .font('Helvetica')
    .fontSize(6.3)
    .fillColor(COLORS.muted)
    .text(url, leftX, footerY + 22, { width: leftWidth, height: 10, ellipsis: true })

  // QR en un panel blanco para que se lea bien al imprimir.
  const panelY = y + (CARD.height - QR_PANEL) / 2
  doc
    .roundedRect(panelX, panelY, QR_PANEL, QR_PANEL, 10)
    .lineWidth(0.8)
    .fillAndStroke(COLORS.white, COLORS.line)
  doc.image(qrPng, panelX + (QR_PANEL - QR_SIZE) / 2, panelY + (QR_PANEL - QR_SIZE) / 2, {
    width: QR_SIZE,
    height: QR_SIZE,
  })

  doc.restore()
}

/** Genera el PDF (A4) con la tarjeta y lo devuelve como Buffer. */
export function renderGiftCardPdf({ gift, url, qrPng }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: {
        Title: `Tarjeta de regalo para ${gift.to || ''}`.trim(),
        Author: 'Corazón de Papel',
        Subject: 'Tarjeta imprimible con código QR',
      },
    })

    const chunks = []
    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const x = (PAGE.width - CARD.width) / 2
    const y = (PAGE.height - CARD.height) / 2

    drawCutMarks(doc, x, y)
    drawCard(doc, x, y, { gift, url, qrPng })
    doc.end()
  })
}
