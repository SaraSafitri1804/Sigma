// Pemrosesan gambar tanda tangan di browser (Canvas):
// - Perkecil sisi terpanjang maksimal 2000 px
// - Deteksi latar kertas & jadikan transparan (tetap menjaga alpha PNG yang sudah transparan)
// - Haluskan tepi coretan (smooth alpha)
// - Potong otomatis sesuai bounding box coretan + padding
// - Kembalikan PNG data URL & Blob

const MAX_DIM = 2000;

export function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gambar tidak dapat dibaca. Pastikan file PNG atau JPG valid.'));
    };
    img.src = url;
  });
}

function drawResizedSource(img) {
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) {
    throw new Error('Dimensi gambar tidak valid.');
  }
  const scale = Math.min(1, MAX_DIM / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  return { canvas, ctx, w, h, resized: scale < 1 };
}

function detectTransparency(data) {
  let transparentCount = 0;
  let opaqueCount = 0;
  const total = data.length / 4;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 245) transparentCount++;
    else opaqueCount++;
  }
  // Anggap gambar sudah transparan jika minimal 2% piksel punya alpha < 245
  return transparentCount > total * 0.02 && opaqueCount > 0;
}

function estimateBackgroundRgb(data, w, h) {
  // Ambil sampel dari tepi gambar (karena kertas umumnya berada di sekeliling tanda tangan)
  const samples = [];
  const stepX = Math.max(1, Math.floor(w / 40));
  const stepY = Math.max(1, Math.floor(h / 40));

  const pushIfOpaque = (x, y) => {
    const idx = (y * w + x) * 4;
    if (data[idx + 3] < 200) return;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  };

  for (let x = 0; x < w; x += stepX) {
    pushIfOpaque(x, 0);
    pushIfOpaque(x, h - 1);
  }
  for (let y = 0; y < h; y += stepY) {
    pushIfOpaque(0, y);
    pushIfOpaque(w - 1, y);
  }

  if (!samples.length) return [255, 255, 255];

  // Ambil median dari piksel yang relatif terang (bila sebagian tepi terkena bayangan)
  const rs = samples.map((s) => s[0]).sort((a, b) => a - b);
  const gs = samples.map((s) => s[1]).sort((a, b) => a - b);
  const bs = samples.map((s) => s[2]).sort((a, b) => a - b);
  const mid = Math.floor(samples.length * 0.65);
  return [rs[Math.min(mid, rs.length - 1)], gs[Math.min(mid, gs.length - 1)], bs[Math.min(mid, bs.length - 1)]];
}

/**
 * Memproses gambar tanda tangan menjadi PNG transparan terpotong rapi.
 * @param {HTMLImageElement} img
 * @param {number} sensitivity 0..100 (semakin besar = semakin agresif menghapus latar abu-abu/bayangan)
 * @returns {Promise<{ blob: Blob, dataUrl: string, width: number, height: number, resized: boolean, alreadyTransparent: boolean }>}
 */
export async function processSignatureImage(img, sensitivity = 45) {
  const { canvas, ctx, w, h, resized } = drawResizedSource(img);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const alreadyTransparent = detectTransparency(data);
  const sens = Math.min(100, Math.max(0, Number(sensitivity) || 0));

  if (!alreadyTransparent) {
    const [bgR, bgG, bgB] = estimateBackgroundRgb(data, w, h);
    const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;

    // Threshold jarak warna & kecerahan dari sensitivitas (0..100)
    const hardDist = 18 + sens * 0.75; // di bawah ini transparan penuh
    const softBand = 28 + sens * 0.45; // zona penghalusan tepi
    const minStrokeLum = Math.max(25, bgLum - (110 - sens * 0.65));

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a === 0) continue;

      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Piksel sangat dekat dengan warna kertas atau terlalu terang -> hapus
      if (dist <= hardDist || lum >= bgLum - (10 - sens * 0.05) && dist < hardDist + softBand * 0.6) {
        data[i + 3] = 0;
        continue;
      }

      if (dist < hardDist + softBand) {
        const t = (dist - hardDist) / softBand;
        const smooth = t * t * (3 - 2 * t); // smoothstep untuk tepi halus
        data[i + 3] = Math.round(a * smooth);
        // Sedikit pertegas kontras tepi tinta agar tidak terlihat berkabut putih
        const darken = 0.72 + 0.28 * smooth;
        data[i] = Math.round(r * darken);
        data[i + 1] = Math.round(g * darken);
        data[i + 2] = Math.round(b * darken);
      } else if (lum > minStrokeLum && dist < hardDist + softBand * 1.4) {
        const extra = Math.max(0, Math.min(1, (minStrokeLum + 35 - lum) / 35));
        data[i + 3] = Math.round(a * extra);
      }
    }
    ctx.putImageData(imageData, 0, 0);
  } else {
    // Jika PNG sudah transparan, tetap terapkan pembersihan halus bila slider > 0 untuk piksel semi-putih tipis
    if (sens > 0) {
      const cutoffAlpha = Math.round(sens * 0.55); // hanya membersihkan noise sangat tipis
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 0 && data[i + 3] < cutoffAlpha) {
          data[i + 3] = 0;
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }
  }

  // Cari bounding box coretan (auto-crop)
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let strokePixels = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 24) {
        strokePixels++;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY || strokePixels < 15) {
    throw new Error(
      'Coretan tanda tangan tidak terdeteksi. Coba turunkan sensitivitas, gunakan pencahayaan lebih terang, atau unggah gambar dengan kontras yang lebih jelas.'
    );
  }

  const pad = Math.max(6, Math.round(Math.max(maxX - minX, maxY - minY) * 0.04));
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);

  const blob = await new Promise((resolve, reject) =>
    outCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal mengekspor gambar tanda tangan ke PNG.'))), 'image/png')
  );

  return {
    blob,
    dataUrl: outCanvas.toDataURL('image/png'),
    width: cw,
    height: ch,
    resized,
    alreadyTransparent,
  };
}

/**
 * Mengukur proporsi piksel gelap (teks/garis) pada area relatif kotak di gambar pratinjau halaman.
 * Mengembalikan rasio 0..1.
 */
export function measureAreaDarkness(imgEl, relRect) {
  if (!imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return 0;
  try {
    const sampleW = 400;
    const scale = sampleW / imgEl.naturalWidth;
    const sampleH = Math.max(1, Math.round(imgEl.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(imgEl, 0, 0, sampleW, sampleH);

    const sx = Math.max(0, Math.floor(relRect.left * sampleW));
    const sy = Math.max(0, Math.floor(relRect.top * sampleH));
    const sw = Math.max(1, Math.min(sampleW - sx, Math.ceil(relRect.width * sampleW)));
    const sh = Math.max(1, Math.min(sampleH - sy, Math.ceil(relRect.height * sampleH)));

    const { data } = ctx.getImageData(sx, sy, sw, sh);
    let dark = 0;
    const total = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 30) continue;
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (lum < 210) dark++;
    }
    return total > 0 ? dark / total : 0;
  } catch {
    return 0;
  }
}
