// Menempelkan blok tanda tangan elektronik (QR Code di kiri, tanda tangan & identitas di kanan) pada halaman dokumen asli.
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const QRCode = require('qrcode');

const DARK = rgb(0.1, 0.12, 0.16);
const GRAY = rgb(0.42, 0.45, 0.5);
const QR_BORDER = rgb(0.9, 0.92, 0.94);

const STAMP_MARKER = 'SIGMA-QR-STAMPED';

// Helvetica hanya mendukung WinAnsi: ganti karakter yang tidak didukung.
const clean = (s = '') =>
  String(s)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\u00A0/g, ' ')
    .replace(/[\r\t]/g, ' ')
    .replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, '?');

const isPng = (b) => Buffer.isBuffer(b) && b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
const isJpg = (b) => Buffer.isBuffer(b) && b.length > 3 && b[0] === 0xff && b[1] === 0xd8;

async function tryEmbedImage(pdf, buf) {
  if (!buf || !buf.length) return null;
  if (isPng(buf)) return pdf.embedPng(buf);
  if (isJpg(buf)) return pdf.embedJpg(buf);
  return null;
}

function truncate(text, font, size, maxW) {
  let t = clean(text);
  if (font.widthOfTextAtSize(t, size) <= maxW) return t;
  while (t.length > 1 && font.widthOfTextAtSize(t + '...', size) > maxW) t = t.slice(0, -1);
  return t + '...';
}

function clampCoord(val, fallback) {
  return typeof val === 'number' && Number.isFinite(val) ? Math.min(1, Math.max(0, val)) : fallback;
}

const BLOCK_RATIO = 80 / 180;
const MIN_REL_WIDTH = 0.22;
const MAX_REL_WIDTH = 0.9;
const DEFAULT_REL_WIDTH = 180 / 595;

function safeBoxPosition(W, H, boxW, boxH, x, y) {
  const availW = Math.max(0, W - boxW);
  const availH = Math.max(0, H - boxH);
  const left = clampCoord(x, 0.92) * availW;
  const top = clampCoord(y, 0.92) * availH;
  const bottom = H - top - boxH;
  return { left, bottom };
}

/**
 * Blok Tanda Tangan Elektronik minimalis:
 * Kiri : QR Code + "SCAN UNTUK VERIFIKASI"
 * Kanan: Mengetahui/Jabatan, Gambar tanda tangan, Nama & gelar, Penanda Tangan/Jabatan
 * Ukuran dan posisi dihitung relatif terhadap dimensi halaman (W, H) sehingga konsisten dengan pratinjau.
 */
async function stampCertificateBlock(pdf, { signatureBuf, qrBuf, label, signerName, signerPosition, page, x, y, width }) {
  const pages = pdf.getPages();
  const targetPage = page || pages.length;
  const pg = pages[Math.min(Math.max(1, targetPage), pages.length) - 1];
  const { width: W, height: H } = pg.getSize();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const qrImg = await pdf.embedPng(qrBuf);
  const sigImg = await tryEmbedImage(pdf, signatureBuf);

  const relW = typeof width === 'number' && Number.isFinite(width)
    ? Math.min(MAX_REL_WIDTH, Math.max(MIN_REL_WIDTH, width))
    : DEFAULT_REL_WIDTH;

  let boxW = W * relW;
  let boxH = boxW * BLOCK_RATIO;
  if (boxH > H * 0.45) {
    boxH = H * 0.45;
    boxW = boxH / BLOCK_RATIO;
  }
  const s = boxW / 180;
  const { left, bottom } = safeBoxPosition(W, H, boxW, boxH, x, y);

  // Kiri: QR Code + "SCAN UNTUK VERIFIKASI" (tanpa border kotak)
  const qrColW = 64 * s;
  const qrSize = 56 * s;
  const qrX = left + (qrColW - qrSize) / 2;
  const qrY = bottom + boxH - qrSize - 4 * s;
  pg.drawImage(qrImg, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const scanCaption = 'SCAN UNTUK VERIFIKASI';
  const scanSize = 4.7 * s;
  const scanW = bold.widthOfTextAtSize(scanCaption, scanSize);
  pg.drawText(scanCaption, {
    x: left + (qrColW - scanW) / 2,
    y: qrY - 8 * s,
    size: scanSize,
    font: bold,
    color: GRAY,
  });

  // Kanan: Label, Gambar Tanda Tangan, Nama & Gelar, Jabatan
  const rightX = left + qrColW + 8 * s;
  const rightW = Math.max(50 * s, left + boxW - rightX);

  pg.drawText(truncate(label || 'Mengetahui, Dosen', bold, 9 * s, rightW), {
    x: rightX,
    y: bottom + boxH - 11 * s,
    size: 9 * s,
    font: bold,
    color: DARK,
  });

  const sigAreaY = bottom + 25 * s;
  const sigAreaH = 38 * s;
  if (sigImg) {
    const ratio = Math.min(rightW / sigImg.width, sigAreaH / sigImg.height);
    const sw = sigImg.width * ratio;
    const sh = sigImg.height * ratio;
    pg.drawImage(sigImg, {
      x: rightX,
      y: sigAreaY + (sigAreaH - sh) / 2,
      width: sw,
      height: sh,
    });
  }

  pg.drawText(truncate(signerName || '-', bold, 8.6 * s, rightW), {
    x: rightX,
    y: bottom + 14 * s,
    size: 8.6 * s,
    font: bold,
    color: DARK,
  });

  pg.drawText(truncate(signerPosition || 'Penanda Tangan', font, 7.2 * s, rightW), {
    x: rightX,
    y: bottom + 4 * s,
    size: 7.2 * s,
    font,
    color: GRAY,
  });
}

/**
 * Membuat PDF bertanda tangan langsung pada halaman dokumen asli (tanpa halaman tambahan).
 */
async function renderSignedPdf(f) {
  let pdf;
  try {
    pdf = await PDFDocument.load(f.pdfBuf, { ignoreEncryption: false });
  } catch (e) {
    throw Object.assign(new Error('PDF tidak dapat dibaca (rusak atau terkunci password).'), { status: 422 });
  }

  const existingKeywords = String(pdf.getKeywords() || '');
  if (existingKeywords.includes(STAMP_MARKER)) {
    return Buffer.from(await pdf.save());
  }

  const qrBuf = await QRCode.toBuffer(f.verifyUrl, {
    type: 'png',
    width: 420,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#000000', light: '#FFFFFF' },
  });

  await stampCertificateBlock(pdf, {
    signatureBuf: f.signatureBuf,
    qrBuf,
    label: f.label,
    signerName: f.signerName,
    signerPosition: f.signerPosition,
    page: f.page || f.qrPage || pdf.getPageCount(),
    x: f.x,
    y: f.y,
    width: f.width,
  });

  if (f.name) pdf.setTitle(clean(f.name));
  pdf.setProducer('SIGMA');
  pdf.setKeywords([STAMP_MARKER]);
  return Buffer.from(await pdf.save());
}

module.exports = { renderSignedPdf, clean };
