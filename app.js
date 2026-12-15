"use strict";

const $ = (id) => document.getElementById(id);
const FAV_KEY = "desainku-palettes-v1";

let toastTimer = null;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${label || text} tersalin ✓`);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    toast(`${label || text} tersalin ✓`);
  }
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

/* ---------- Tabs ---------- */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".panel").forEach((p) =>
      p.classList.toggle("active", p.id === `panel-${tab.dataset.tab}`));
  });
});

/* ---------- Palet dari foto ---------- */
function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = reject;
    img.src = url;
  });
}

function extractPalette(img, count = 6) {
  const size = 140;
  const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const buckets = new Map();
  let total = 0;
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 200) continue;
    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r; bucket.g += g; bucket.b += b; bucket.n += 1;
    buckets.set(key, bucket);
    total += 1;
  }
  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, count)
    .map((bucket) => ({
      hex: rgbToHex(bucket.r / bucket.n, bucket.g / bucket.n, bucket.b / bucket.n),
      pct: total ? Math.round((bucket.n / total) * 100) : 0
    }));
}

function renderSwatches(container, colors) {
  container.innerHTML = colors.map(({ hex, pct }) => `
    <button type="button" class="swatch" data-hex="${hex}" title="Copy ${hex}">
      <span class="color" style="background:${hex}"></span>
      <span class="hex">${hex}</span>
      ${pct !== undefined ? `<span class="pct">${pct}% gambar</span>` : ""}
    </button>`).join("");
  container.querySelectorAll(".swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => copyText(swatch.dataset.hex));
  });
}

$("photoInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const { img, url } = await loadImageFile(file);
    const preview = $("photoPreview");
    preview.src = url;
    preview.hidden = false;
    const colors = extractPalette(img);
    renderSwatches($("photoPalette"), colors);
    $("photoStatus").textContent =
      `Dapat ${colors.length} warna dominan dari ${img.naturalWidth} × ${img.naturalHeight} px. Tap warna buat copy hex-nya.`;
  } catch {
    $("photoStatus").textContent = "Gambarnya tidak bisa dibaca. Coba gambar lain ya.";
  }
});

/* ---------- Generator palet ---------- */
let currentPalette = [];

function generatePalette() {
  const base = Math.floor(Math.random() * 360);
  const schemes = [
    [0, 30, 60, 180, 210],
    [0, 45, 90, 180, 225],
    [0, 120, 150, 240, 270],
    [0, 20, 160, 180, 340],
    [0, 60, 120, 180, 240]
  ];
  const scheme = schemes[Math.floor(Math.random() * schemes.length)];
  const lightness = [32, 45, 55, 65, 78].sort(() => Math.random() - 0.5);
  currentPalette = scheme.map((offset, i) => ({
    hex: hslToHex(base + offset + (Math.random() * 14 - 7), 62 + Math.random() * 28, lightness[i])
  }));
  renderSwatches($("genPalette"), currentPalette);
}

function loadFavorites() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; }
  catch { return []; }
}

function renderFavorites() {
  const favorites = loadFavorites();
  const box = $("favPalettes");
  if (!favorites.length) {
    box.innerHTML = `<p class="empty-note">Belum ada palet favorit. Buat palet yang kamu suka, lalu pencet “♥ Simpan favorit”.</p>`;
    return;
  }
  box.innerHTML = favorites.map((palette, index) => `
    <div class="fav">
      <div class="fav-strip">
        ${palette.map((hex) => `<button type="button" data-hex="${hex}" style="background:${hex}" title="Copy ${hex}"></button>`).join("")}
      </div>
      <div class="fav-meta">
        <span>${palette.join("  ")}</span>
        <button type="button" class="small-btn" data-delete="${index}">Hapus</button>
      </div>
    </div>`).join("");
  box.querySelectorAll("[data-hex]").forEach((btn) =>
    btn.addEventListener("click", () => copyText(btn.dataset.hex)));
  box.querySelectorAll("[data-delete]").forEach((btn) =>
    btn.addEventListener("click", () => {
      const list = loadFavorites();
      list.splice(Number(btn.dataset.delete), 1);
      localStorage.setItem(FAV_KEY, JSON.stringify(list));
      renderFavorites();
      toast("Palet favorit dihapus");
    }));
}

$("genBtn").addEventListener("click", generatePalette);
$("savePaletteBtn").addEventListener("click", () => {
  const favorites = loadFavorites();
  favorites.unshift(currentPalette.map((c) => c.hex));
  localStorage.setItem(FAV_KEY, JSON.stringify(favorites.slice(0, 30)));
  renderFavorites();
  toast("Palet tersimpan di favorit ♥");
});

/* ---------- Ukuran siap pakai ---------- */
const SIZES = [
  { icon: "📱", name: "Feed IG potret", size: "1080 × 1350 px", note: "rasio 4:5, paling besar di feed" },
  { icon: "🟦", name: "Feed IG persegi", size: "1080 × 1080 px", note: "rasio 1:1" },
  { icon: "📲", name: "Story / Reels", size: "1080 × 1920 px", note: "rasio 9:16 layar penuh" },
  { icon: "▶️", name: "Thumbnail YouTube", size: "1280 × 720 px", note: "rasio 16:9" },
  { icon: "🖨️", name: "Poster A4 cetak", size: "2480 × 3508 px", note: "21 × 29,7 cm @300 DPI" },
  { icon: "📄", name: "Poster A3 cetak", size: "3508 × 4961 px", note: "29,7 × 42 cm @300 DPI" },
  { icon: "👕", name: "Desain kaos", size: "4500 × 5400 px", note: "sablon DTG, transparan" },
  { icon: "🖥️", name: "Presentasi 16:9", size: "1920 × 1080 px", note: "slide layar lebar" },
  { icon: "💬", name: "Status WA", size: "1080 × 1920 px", note: "rasio 9:16" },
  { icon: "🏷️", name: "Foto produk", size: "1080 × 1080 px", note: "marketplace persegi" }
];

$("sizeGrid").innerHTML = SIZES.map((item) => `
  <button type="button" class="size-card" data-size="${item.size}">
    <span class="icon">${item.icon}</span>
    <strong>${item.name}</strong>
    <span>${item.size}<br>${item.note}</span>
  </button>`).join("");
document.querySelectorAll(".size-card").forEach((card) => {
  card.addEventListener("click", () => copyText(card.dataset.size.replace(" px", ""), card.dataset.size));
});

function updateConvert() {
  const cmW = parseFloat($("cmW").value) || 0;
  const cmH = parseFloat($("cmH").value) || 0;
  const dpi = Number($("dpi").value);
  const pxW = Math.round((cmW / 2.54) * dpi);
  const pxH = Math.round((cmH / 2.54) * dpi);
  $("convertResult").textContent = `${pxW} × ${pxH} px  •  tap buat copy`;
  $("convertResult").dataset.copy = `${pxW} × ${pxH}`;
}
["cmW", "cmH", "dpi"].forEach((id) => $(id).addEventListener("input", updateConvert));
$("convertResult").addEventListener("click", () =>
  copyText($("convertResult").dataset.copy, `${$("convertResult").dataset.copy} px`));

/* ---------- Kompres gambar ---------- */
let compressFile = null;
let compressImage = null;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

$("compressInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const { img, url } = await loadImageFile(file);
    compressFile = file;
    compressImage = img;
    const preview = $("compressPreview");
    preview.src = url;
    preview.hidden = false;
    $("compressControls").hidden = false;
    $("compressStatus").textContent =
      `Asli: ${img.naturalWidth} × ${img.naturalHeight} px • ${formatBytes(file.size)}`;
  } catch {
    toast("Gambarnya tidak bisa dibaca");
  }
});

$("quality").addEventListener("input", () => {
  $("qualityLabel").textContent = `${$("quality").value}%`;
});

$("compressBtn").addEventListener("click", () => {
  if (!compressImage) return;
  const maxWidth = Number($("maxWidth").value);
  const scale = Math.min(1, maxWidth / compressImage.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(compressImage.naturalWidth * scale);
  canvas.height = Math.round(compressImage.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(compressImage, 0, 0, canvas.width, canvas.height);
  canvas.toBlob((blob) => {
    if (!blob) { toast("Kompres gagal, coba lagi ya"); return; }
    const name = (compressFile.name.replace(/\.[^.]+$/, "") || "gambar") + "-kecil.jpg";
    downloadBlob(blob, name);
    const saved = compressFile.size > blob.size
      ? ` Hemat ${Math.round((1 - blob.size / compressFile.size) * 100)}%.`
      : "";
    $("compressStatus").textContent =
      `Hasil: ${canvas.width} × ${canvas.height} px • ${formatBytes(blob.size)} (asli ${formatBytes(compressFile.size)}).${saved}`;
    toast("Gambar terkompres terunduh ✓");
  }, "image/jpeg", Number($("quality").value) / 100);
});

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- Watermark ---------- */
let wmImage = null;
let wmFile = null;

function drawWatermark() {
  if (!wmImage) return;
  const canvas = $("wmCanvas");
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(wmImage.naturalWidth, wmImage.naturalHeight));
  canvas.width = Math.round(wmImage.naturalWidth * scale);
  canvas.height = Math.round(wmImage.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(wmImage, 0, 0, canvas.width, canvas.height);

  const text = $("wmText").value.trim() || "@desain.muhammad";
  const pos = $("wmPos").value;
  const opacity = Number($("wmOpacity").value) / 100;
  const fontSize = pos === "center"
    ? Math.max(28, canvas.width / 11)
    : Math.max(18, canvas.width / 26);
  ctx.font = `800 ${fontSize}px system-ui, Arial, sans-serif`;
  ctx.globalAlpha = opacity;
  const pad = fontSize * 0.7;
  let x = canvas.width - pad, y = canvas.height - pad;
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  if (pos === "bl") { x = pad; ctx.textAlign = "left"; }
  if (pos === "tr") { y = pad; ctx.textBaseline = "top"; }
  if (pos === "tl") { x = pad; y = pad; ctx.textAlign = "left"; ctx.textBaseline = "top"; }
  if (pos === "center") {
    x = canvas.width / 2; y = canvas.height / 2;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 10);
    ctx.shadowColor = "rgba(0,0,0,.45)";
    ctx.shadowBlur = fontSize / 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, 0, 0);
    ctx.restore();
  } else {
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = fontSize / 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x, y);
  }
  ctx.globalAlpha = 1;
  canvas.hidden = false;
}

$("wmInput").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const { img } = await loadImageFile(file);
    wmImage = img;
    wmFile = file;
    $("wmControls").hidden = false;
    drawWatermark();
  } catch {
    toast("Gambarnya tidak bisa dibaca");
  }
});
["wmText", "wmPos", "wmOpacity"].forEach((id) =>
  $(id).addEventListener("input", () => {
    $("wmOpacityLabel").textContent = `${$("wmOpacity").value}%`;
    drawWatermark();
  }));

$("wmBtn").addEventListener("click", () => {
  if (!wmImage) return;
  drawWatermark();
  $("wmCanvas").toBlob((blob) => {
    if (!blob) { toast("Gagal membuat gambar, coba lagi ya"); return; }
    const name = ((wmFile && wmFile.name.replace(/\.[^.]+$/, "")) || "desain") + "-watermark.jpg";
    downloadBlob(blob, name);
    toast("Gambar ber-watermark terunduh ✓");
  }, "image/jpeg", 0.92);
});

/* ---------- Pasang pintasan ---------- */
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});
$("installBtn").addEventListener("click", async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
  } else {
    toast("Di Chrome: menu ⋮ → Tambahkan ke Layar utama. Di Safari: Bagikan → Tambahkan ke Layar Utama.");
    document.querySelector(".shortcut-note").scrollIntoView({ behavior: "smooth" });
  }
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

generatePalette();
renderFavorites();
updateConvert();

/* Tombol Pasang disembunyikan kalau aplikasi sudah terpasang
   (dibuka dari ikon layar utama / mode standalone). */
(function hideInstallButtonWhenInstalled() {
  const btn = document.getElementById("installBtn");
  if (!btn) return;
  const isInstalled = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true;
  const apply = () => { if (isInstalled()) { btn.hidden = true; document.querySelectorAll(".shortcut-note").forEach((n) => { n.hidden = true; }); } };
  apply();
  window.addEventListener("appinstalled", () => { btn.hidden = true; document.querySelectorAll(".shortcut-note").forEach((n) => { n.hidden = true; }); });
  ["standalone","fullscreen","minimal-ui"].forEach((mode) => {
    const mq = window.matchMedia(`(display-mode: ${mode})`);
    if (mq.addEventListener) mq.addEventListener("change", apply);
  });
})();


/* ---------- Hapus background AI (MODNet di browser) ---------- */
let bgFile = null;
let bgSegmenterPromise = null;

$("bgInput").addEventListener("change", () => {
  const file = $("bgInput").files[0];
  if (!file) return;
  bgFile = file;
  $("bgPreview").src = URL.createObjectURL(file);
  $("bgPreview").hidden = false;
  $("bgControls").hidden = false;
  $("bgResult").hidden = true;
  $("bgDownload").hidden = true;
  $("bgStatus").textContent = "Foto siap. Tap Hapus background buat mulai.";
});

async function loadBgSegmenter() {
  if (!bgSegmenterPromise) {
    bgSegmenterPromise = (async () => {
      const { pipeline, env } = await import(
        "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2/dist/transformers.min.js"
      );
      env.allowLocalModels = false;
      return pipeline("background-removal", "Xenova/modnet", {
        dtype: "q8",
        progress_callback: (progress) => {
          if (progress && progress.status === "progress" && progress.total) {
            const pct = Math.round((progress.loaded / progress.total) * 100);
            $("bgProgressWrap").hidden = false;
            $("bgProgressFill").style.width = `${pct}%`;
            $("bgStatus").textContent = `Mengunduh model AI… ${pct}% (sekali saja, setelah itu tersimpan)`;
          }
        }
      });
    })();
  }
  return bgSegmenterPromise;
}

$("bgBtn").addEventListener("click", async () => {
  if (!bgFile) return;
  const btn = $("bgBtn");
  btn.disabled = true;
  btn.textContent = "Memproses…";
  $("bgResult").hidden = true;
  $("bgDownload").hidden = true;
  const started = performance.now();
  try {
    $("bgStatus").textContent = "Menyiapkan AI…";
    const segmenter = await loadBgSegmenter();
    $("bgProgressWrap").hidden = true;
    $("bgStatus").textContent = "AI sedang menghapus background…";
    const imageUrl = URL.createObjectURL(bgFile);
    const output = await segmenter(imageUrl);
    URL.revokeObjectURL(imageUrl);
    const resultImage = Array.isArray(output) ? output[0] : output;

    let blob;
    if (resultImage.channels === 4) {
      blob = await resultImage.toBlob("image/png");
    } else {
      // Keluaran berupa masker: gabungkan dengan foto asli sebagai transparansi.
      const original = await createImageBitmap(bgFile);
      const canvas = document.createElement("canvas");
      canvas.width = original.width;
      canvas.height = original.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(original, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = resultImage.width;
      maskCanvas.height = resultImage.height;
      const maskCtx = maskCanvas.getContext("2d");
      const maskData = maskCtx.createImageData(resultImage.width, resultImage.height);
      for (let i = 0; i < resultImage.width * resultImage.height; i++) {
        const value = resultImage.data[i * resultImage.channels];
        maskData.data[i * 4] = value;
        maskData.data[i * 4 + 1] = value;
        maskData.data[i * 4 + 2] = value;
        maskData.data[i * 4 + 3] = 255;
      }
      maskCtx.putImageData(maskData, 0, 0);
      const scaledMask = document.createElement("canvas");
      scaledMask.width = canvas.width;
      scaledMask.height = canvas.height;
      const scaledCtx = scaledMask.getContext("2d");
      scaledCtx.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);
      const maskPixels = scaledCtx.getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < canvas.width * canvas.height; i++) {
        pixels.data[i * 4 + 3] = maskPixels.data[i * 4];
      }
      ctx.putImageData(pixels, 0, 0);
      blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    }

    const resultUrl = URL.createObjectURL(blob);
    $("bgResult").src = resultUrl;
    $("bgResult").hidden = false;
    const download = $("bgDownload");
    download.href = resultUrl;
    download.hidden = false;
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    $("bgStatus").textContent = `Berhasil dalam ${seconds} detik. Hasilnya PNG transparan, siap ditempel di Canva.`;
    toast("Background berhasil dihapus ✂️");
  } catch (error) {
    console.error(error);
    $("bgStatus").textContent =
      "Gagal memproses. Cek koneksi internet buat unduhan model pertama, lalu coba foto lain atau foto yang lebih kecil.";
  } finally {
    btn.disabled = false;
    btn.textContent = "✂️ Hapus background";
    $("bgProgressWrap").hidden = true;
  }
});
