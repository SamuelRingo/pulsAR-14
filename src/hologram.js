import * as THREE from 'three';

const TRANSCRIPT_W = 1024;
const TRANSCRIPT_H = 512;
const IMAGE_W = 512;
const IMAGE_H = 620;

// Matches the CSS palette in DESIGN_REFERENCE_FILE.md §3 so the 3D CanvasTexture hologram
// panels and the 2D dom-overlay console look like one unified 1977 mission control interface.
export const HOLO_STYLE = {
  bg: 'rgba(11, 14, 20, 0.82)',
  border: 'rgba(242, 184, 75, 0.45)',
  amber: '#F2B84B',
  cream: '#E6DEC8',
  creamDim: 'rgba(230, 222, 200, 0.58)',
  tickWidth: 2,
  glowBlur: 6, // calm phosphor, no heavy neon
};

export function createHologramSystem({ assetUrl, prefersReducedMotion = false } = {}) {
  const group = new THREE.Group();
  group.name = 'Hologram_Root';
  group.visible = false;

  const pivot = new THREE.Group();
  pivot.name = 'Hologram_Billboard_Pivot';
  group.add(pivot);

  let accentHex = HOLO_STYLE.amber; // phosphor amber default — matches --gold in style.css
  const accentColor = new THREE.Color(accentHex);
  const targetAccent = new THREE.Color(accentHex);
  let targetOpacity = 0;
  let currentOpacity = 0;

  // --- 1. Transcript Hologram Plane (1024x512 CanvasTexture, 2 triangles) ---
  const tCanvas = document.createElement('canvas');
  tCanvas.width = TRANSCRIPT_W;
  tCanvas.height = TRANSCRIPT_H;
  const tCtx = tCanvas.getContext('2d');

  // Offscreen text layer used for destination-in top-edge alpha fade
  const textLayerCanvas = document.createElement('canvas');
  textLayerCanvas.width = TRANSCRIPT_W;
  textLayerCanvas.height = 376;
  const textLayerCtx = textLayerCanvas.getContext('2d');

  const tTexture = new THREE.CanvasTexture(tCanvas);
  tTexture.colorSpace = THREE.SRGBColorSpace;
  tTexture.minFilter = THREE.LinearFilter;
  tTexture.magFilter = THREE.LinearFilter;

  const tGeo = new THREE.PlaneGeometry(0.33, 0.165);
  const tMat = new THREE.MeshBasicMaterial({
    map: tTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const transcriptMesh = new THREE.Mesh(tGeo, tMat);
  transcriptMesh.position.set(0.02, 0.34, -0.04);
  transcriptMesh.renderOrder = 10;

  const tBorderGeo = new THREE.EdgesGeometry(tGeo);
  const tBorderMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0,
  });
  transcriptMesh.add(new THREE.LineSegments(tBorderGeo, tBorderMat));
  pivot.add(transcriptMesh);

  // --- 2. Image / Portrait Hologram Plane (512x620 CanvasTexture, 2 triangles) ---
  const iCanvas = document.createElement('canvas');
  iCanvas.width = IMAGE_W;
  iCanvas.height = IMAGE_H;
  const iCtx = iCanvas.getContext('2d');

  const iTexture = new THREE.CanvasTexture(iCanvas);
  iTexture.colorSpace = THREE.SRGBColorSpace;
  iTexture.minFilter = THREE.LinearFilter;
  iTexture.magFilter = THREE.LinearFilter;

  const iGeo = new THREE.PlaneGeometry(0.135, 0.165);
  const iMat = new THREE.MeshBasicMaterial({
    map: iTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const imageMesh = new THREE.Mesh(iGeo, iMat);
  imageMesh.position.set(-0.26, 0.22, -0.04);
  imageMesh.rotation.y = 0.14;
  imageMesh.renderOrder = 10;

  const iBorderGeo = new THREE.EdgesGeometry(iGeo);
  const iBorderMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: 0,
  });
  imageMesh.add(new THREE.LineSegments(iBorderGeo, iBorderMat));
  pivot.add(imageMesh);

  // Internal state so we only redraw when content actually changes
  let lastImageRequestId = 0;
  const camLocalVec = new THREE.Vector3();

  function setAccentColor(hex) {
    accentHex = hex;
    targetAccent.set(hex);
  }

  function redrawTranscript({ header, badge, lines, highlightLast = true }) {
    const ctx = tCtx;
    ctx.clearRect(0, 0, TRANSCRIPT_W, TRANSCRIPT_H);

    // Translucent CRT hologram panel backing — synced to HOLO_STYLE.bg (DESIGN_REFERENCE_FILE.md §3)
    ctx.fillStyle = HOLO_STYLE.bg;
    roundRect(ctx, 8, 8, TRANSCRIPT_W - 16, TRANSCRIPT_H - 16, 20);
    ctx.fill();

    // Subtle scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let y = 12; y < TRANSCRIPT_H - 12; y += 6) {
      ctx.fillRect(12, y, TRANSCRIPT_W - 24, 2);
    }

    // Header bar
    ctx.fillStyle = hexWithAlpha(accentHex, 0.14);
    roundRect(ctx, 20, 20, TRANSCRIPT_W - 40, 62, 12);
    ctx.fill();

    ctx.strokeStyle = hexWithAlpha(accentHex, 0.45);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Measure the right badge first so the left chapter title can never run into it.
    const BADGE_FONT = '700 21px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const TITLE_FONT = '600 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const HEADER_PAD_L = 40;
    const HEADER_PAD_R = 36;
    const HEADER_GAP = 20;

    let badgeW = 0;
    if (badge) {
      ctx.font = BADGE_FONT;
      badgeW = Math.min(ctx.measureText(badge).width + 36, 460);
    }
    const maxTitleW = badge
      ? TRANSCRIPT_W - badgeW - HEADER_PAD_L - HEADER_PAD_R - HEADER_GAP
      : TRANSCRIPT_W - HEADER_PAD_L - HEADER_PAD_R;

    // Chapter label on left (ellipsis-truncated to the space left of the badge)
    ctx.font = TITLE_FONT;
    ctx.fillStyle = accentHex;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      truncateToWidth(ctx, header || 'VOYAGER GOLDEN RECORD', maxTitleW),
      HEADER_PAD_L,
      52,
    );

    // Speaker / Language badge on right: sharp 3px corners to match the CSS --radius console theme
    if (badge) {
      ctx.font = BADGE_FONT;
      const bx = TRANSCRIPT_W - HEADER_PAD_R - badgeW;
      ctx.fillStyle = hexWithAlpha(accentHex, 0.24);
      roundRect(ctx, bx, 31, badgeW, 40, 3);
      ctx.fill();
      ctx.strokeStyle = hexWithAlpha(accentHex, 0.8);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = HOLO_STYLE.cream;
      ctx.textAlign = 'center';
      ctx.fillText(truncateToWidth(ctx, badge, badgeW - 20), bx + badgeW / 2, 52);
    }

    // Wrap lines onto the dedicated text layer, anchored safely above bottom brackets
    const tc = textLayerCtx;
    tc.clearRect(0, 0, TRANSCRIPT_W, textLayerCanvas.height);

    const wrappedRows = [];
    const maxTextWidth = TRANSCRIPT_W - 60;
    tc.font = '600 32px -apple-system, "Segoe UI", Roboto, sans-serif';

    (lines || []).forEach((lineText, idx) => {
      const isCurrent = highlightLast && idx === lines.length - 1;
      const chunks = wrapLine(tc, lineText, maxTextWidth);
      chunks.forEach((chunk) => {
        wrappedRows.push({ text: chunk, isCurrent });
      });
    });

    const lineHeight = 44;
    const maxVisibleRows = 7;
    const visibleRows = wrappedRows.slice(-maxVisibleRows);
    let y = textLayerCanvas.height - 42;

    tc.textAlign = 'center';
    tc.textBaseline = 'alphabetic';

    for (let i = visibleRows.length - 1; i >= 0; i--) {
      const row = visibleRows[i];
      const distanceFromBottom = visibleRows.length - 1 - i;
      const alpha = row.isCurrent ? 1.0 : Math.max(0.28, 0.78 - distanceFromBottom * 0.14);

      tc.save();
      tc.font = row.isCurrent
        ? '600 32px -apple-system, "Segoe UI", Roboto, sans-serif'
        : '400 29px -apple-system, "Segoe UI", Roboto, sans-serif';
      tc.fillStyle = row.isCurrent
        ? `rgba(255, 252, 240, ${alpha})`
        : `rgba(230, 222, 200, ${alpha})`; // HOLO_STYLE.cream (#E6DEC8) instead of a cool blue-white
      if (row.isCurrent) {
        tc.shadowColor = hexWithAlpha(accentHex, 0.75);
        tc.shadowBlur = HOLO_STYLE.glowBlur; // calm phosphor glow, no heavy neon
      }
      tc.fillText(row.text, TRANSCRIPT_W / 2, y);
      tc.restore();

      y -= lineHeight;
    }

    // Top-edge alpha fade via destination-in gradient
    tc.save();
    tc.globalCompositeOperation = 'destination-in';
    const fadeGrad = tc.createLinearGradient(0, 0, 0, textLayerCanvas.height);
    fadeGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    fadeGrad.addColorStop(0.28, 'rgba(0, 0, 0, 1)');
    fadeGrad.addColorStop(1.0, 'rgba(0, 0, 0, 1)');
    tc.fillStyle = fadeGrad;
    tc.fillRect(0, 0, TRANSCRIPT_W, textLayerCanvas.height);
    ctx.drawImage(textLayerCanvas, 0, 102);
    tc.restore();

    // Corner CRT ticks
    drawCornerTicks(ctx, TRANSCRIPT_W, TRANSCRIPT_H, accentHex, 28, 16);
    tTexture.needsUpdate = true;
  }

  function redrawImageCard(card, loadedImg = null) {
    const ctx = iCtx;
    ctx.clearRect(0, 0, IMAGE_W, IMAGE_H);

    // Outer CRT card container — synced to HOLO_STYLE.bg (DESIGN_REFERENCE_FILE.md §3)
    ctx.fillStyle = HOLO_STYLE.bg;
    roundRect(ctx, 8, 8, IMAGE_W - 16, IMAGE_H - 16, 18);
    ctx.fill();

    // Inner art viewport
    const artX = 24;
    const artY = 24;
    const artW = IMAGE_W - 48;
    const artH = 400;

    ctx.save();
    roundRect(ctx, artX, artY, artW, artH, 12);
    ctx.clip();

    if (loadedImg) {
      // Cover-fit real photo into the CRT frame
      const scale = Math.max(artW / loadedImg.width, artH / loadedImg.height);
      const dw = loadedImg.width * scale;
      const dh = loadedImg.height * scale;
      ctx.drawImage(
        loadedImg,
        artX + (artW - dw) / 2,
        artY + (artH - dh) / 2,
        dw,
        dh,
      );
      // Subtle warm CRT tint overlay
      ctx.fillStyle = hexWithAlpha(accentHex, 0.08);
      ctx.fillRect(artX, artY, artW, artH);
    } else {
      drawProceduralCardArt(ctx, artX, artY, artW, artH, card?.kind || 'welcome', accentHex);
    }

    // CRT scanlines over viewport
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let y = artY; y < artY + artH; y += 5) {
      ctx.fillRect(artX, y, artW, 2);
    }
    ctx.restore();

    // Viewport border
    ctx.strokeStyle = hexWithAlpha(accentHex, 0.65);
    ctx.lineWidth = 2;
    roundRect(ctx, artX, artY, artW, artH, 12);
    ctx.stroke();

    // Caption area. Text is measured and wrapped/ellipsised inside IMAGE_W - 44 (22px padding
    // each side) instead of being squashed with fillText's maxWidth, so no glyph touches the frame.
    const capX = 22;
    const capW = IMAGE_W - 44;
    let capY = 444;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    ctx.font = '700 30px -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = HOLO_STYLE.cream;
    for (const line of wrapClamp(ctx, card?.title || 'Voyager Golden Record', capW, 2)) {
      ctx.fillText(line, capX, capY);
      capY += 36;
    }

    capY += 4;
    ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = accentHex;
    for (const line of wrapClamp(ctx, card?.subtitle || '1977 · NASA / JPL', capW, 2)) {
      ctx.fillText(line, capX, capY);
      capY += 27;
    }

    // Subtle archive tag (no file-path debug note). Sits below the caption, clear of corner ticks.
    ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = HOLO_STYLE.creamDim;
    ctx.fillText(
      truncateToWidth(ctx, 'ARCHIVE · VOYAGER 1977', capW),
      capX,
      Math.min(Math.max(capY + 8, 540), 562),
    );

    drawCornerTicks(ctx, IMAGE_W, IMAGE_H, accentHex, 22, 14);
    iTexture.needsUpdate = true;
  }

  function setImageCard(card) {
    const reqId = ++lastImageRequestId;
    if (!card) {
      redrawImageCard({ title: 'Voyager 1', subtitle: '1977 — Interstellar', kind: 'welcome' }, null);
      return;
    }

    // Always draw procedural frame immediately so there is zero pop-in
    redrawImageCard(card, null);

    // If user supplied a real image (placeholder: false), load it cleanly
    if (!card.placeholder && card.src && typeof assetUrl === 'function') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (reqId === lastImageRequestId) {
          redrawImageCard(card, img);
        }
      };
      img.onerror = () => {
        // Keep the procedural fallback on missing file
      };
      img.src = assetUrl(card.src);
    }
  }

  function showWelcome(prolog) {
    group.visible = true;
    targetOpacity = 1;
    setAccentColor('#F2B84B');
    redrawTranscript({
      header: 'PROLOG · SAMUDERA SEMESTA',
      badge: 'VOYAGER 1 · 1977',
      lines: prolog.welcomeLines,
      highlightLast: true,
    });
    setImageCard({
      title: 'Golden Record Cover',
      subtitle: 'Piringan Emas · NASA 1977',
      kind: 'welcome',
      placeholder: true,
    });
  }

  function showOutro(outro) {
    group.visible = true;
    targetOpacity = 1;
    setAccentColor(outro.auraColor || '#6CD4FF');
    redrawTranscript({
      header: outro.header,
      badge: outro.badge,
      lines: outro.lines,
      highlightLast: true,
    });
    setImageCard(outro.imageCard);
  }

  function setVisible(visible) {
    if (visible) {
      group.visible = true;
      targetOpacity = 1;
    } else {
      targetOpacity = 0;
    }
  }

  function reset() {
    targetOpacity = 0;
    currentOpacity = 0;
    tMat.opacity = 0;
    iMat.opacity = 0;
    tBorderMat.opacity = 0;
    iBorderMat.opacity = 0;
    group.visible = false;
  }

  function update(camera, delta, elapsedTime) {
    if (!group.visible && targetOpacity === 0) return;

    const fadeRate = Math.min(delta * 4.5, 1);
    currentOpacity += (targetOpacity - currentOpacity) * fadeRate;

    if (currentOpacity < 0.01 && targetOpacity === 0) {
      group.visible = false;
      return;
    }

    accentColor.lerp(targetAccent, Math.min(delta * 3.0, 1));
    tBorderMat.color.copy(accentColor);
    iBorderMat.color.copy(accentColor);

    tMat.opacity = currentOpacity * 0.96;
    iMat.opacity = currentOpacity * 0.96;
    tBorderMat.opacity = currentOpacity * 0.72;
    iBorderMat.opacity = currentOpacity * 0.72;

    // Gentle yaw-only billboarding toward camera in hologram's own space
    if (camera) {
      camLocalVec.copy(camera.position);
      group.worldToLocal(camLocalVec);
      const targetYaw = Math.atan2(camLocalVec.x, camLocalVec.z);
      const yawDiff = normalizeAngle(targetYaw - pivot.rotation.y);
      pivot.rotation.y += yawDiff * Math.min(delta * 6.0, 1);
    }

    // Subtle zero-gravity hover
    if (!prefersReducedMotion) {
      transcriptMesh.position.y = 0.34 + Math.sin(elapsedTime * 1.4) * 0.004;
      imageMesh.position.y = 0.22 + Math.cos(elapsedTime * 1.2) * 0.004;
    }
  }

  // Initialize blank canvas textures once so compileAsync compiles cleanly
  showWelcome({
    welcomeLines: ['Mempersiapkan proyeksi hologram...'],
  });
  reset();

  return {
    group,
    showWelcome,
    showOutro,
    redrawTranscript,
    setImageCard,
    setAccentColor,
    setVisible,
    reset,
    update,
  };
}

/* ---------------------------- Canvas Helpers ----------------------------- */

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function hexWithAlpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 242; // fallback: phosphor amber #F2B84B
  const g = parseInt(clean.slice(2, 4), 16) || 184;
  const b = parseInt(clean.slice(4, 6), 16) || 75;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Truncate to maxWidth with a trailing ellipsis, using the ctx's current font.
function truncateToWidth(ctx, text, maxWidth) {
  const str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ell = '…';
  let end = str.length;
  while (end > 0 && ctx.measureText(str.slice(0, end).trimEnd() + ell).width > maxWidth) end--;
  return end > 0 ? str.slice(0, end).trimEnd() + ell : ell;
}

// Word-wrap into at most maxLines; whatever doesn't fit is ellipsised on the last line.
function wrapClamp(ctx, text, maxWidth, maxLines) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  let i = 0;
  for (; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      if (lines.length === maxLines - 1) break;
      lines.push(line);
      line = words[i];
    }
  }
  if (line) {
    // Anything left (incl. this line's overflow) gets folded into the final, truncated line.
    const rest = words.slice(i + (line === words[i] ? 1 : 0));
    const final = rest.length && i < words.length ? [line, ...rest].join(' ') : line;
    lines.push(truncateToWidth(ctx, final, maxWidth));
  }
  return lines.length ? lines : [''];
}

function wrapLine(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  // Prevent awkward single-word orphan wraps on the final line when possible
  if (lines.length >= 2) {
    const last = lines[lines.length - 1];
    const prevWords = lines[lines.length - 2].split(' ');
    if (!last.includes(' ') && prevWords.length > 2) {
      const moved = prevWords.pop();
      const candidateLast = `${moved} ${last}`;
      if (ctx.measureText(candidateLast).width <= maxWidth) {
        lines[lines.length - 2] = prevWords.join(' ');
        lines[lines.length - 1] = candidateLast;
      }
    }
  }
  return lines;
}

function drawCornerTicks(ctx, w, h, color, len, pad) {
  ctx.strokeStyle = color;
  ctx.lineWidth = HOLO_STYLE.tickWidth; // hairline NASA Mission Control tick, not a thick cyberpunk frame
  ctx.beginPath();
  // Top-left
  ctx.moveTo(pad, pad + len);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + len, pad);
  // Top-right
  ctx.moveTo(w - pad - len, pad);
  ctx.lineTo(w - pad, pad);
  ctx.lineTo(w - pad, pad + len);
  // Bottom-left
  ctx.moveTo(pad, h - pad - len);
  ctx.lineTo(pad, h - pad);
  ctx.lineTo(pad + len, h - pad);
  // Bottom-right
  ctx.moveTo(w - pad - len, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(w - pad, h - pad - len);
  ctx.stroke();
}

function drawProceduralCardArt(ctx, x, y, w, h, kind, accentHex) {
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Deep space background gradient
  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, w * 0.85);
  grad.addColorStop(0, hexWithAlpha(accentHex, 0.22));
  grad.addColorStop(1, '#0B0E14');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Subtle star speckles
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 36; i++) {
    const sx = x + ((i * 97) % w);
    const sy = y + ((i * 53) % h);
    ctx.fillRect(sx, sy, 2, 2);
  }

  ctx.strokeStyle = accentHex;
  ctx.fillStyle = hexWithAlpha(accentHex, 0.25);
  ctx.lineWidth = 2.5;

  if (kind === 'welcome' || kind === 'pulsar-map') {
    // 14-Pulsar radial diagram + hydrogen transition motif
    const px = cx;
    const py = cy - 10;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2 + 0.2;
      const len = 65 + ((i * 37) % 85);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      ctx.stroke();

      // Binary tick mark along ray
      const tx = px + Math.cos(ang) * (len * 0.65);
      const ty = py + Math.sin(ang) * (len * 0.65);
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fillStyle = accentHex;
    ctx.fill();

    // U-238 decay circle at bottom-right
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(x + w - 70, y + h - 65, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('U-238', x + w - 70, y + h - 72);
  } else if (kind === 'portrait-waldheim' || kind === 'portrait-carter') {
    // Retro CRT silhouette portrait + emblem ring
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 128, 0, Math.PI * 2);
    ctx.stroke();

    // Head & shoulders silhouette
    ctx.fillStyle = hexWithAlpha(accentHex, 0.35);
    ctx.beginPath();
    ctx.arc(cx, cy - 42, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(cx, cy + 72, 78, 52, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Podium/document bar
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '600 18px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'portrait-waldheim' ? 'UNITED NATIONS · 1977' : 'THE WHITE HOUSE · 1977', cx, y + h - 42);
  } else if (kind === 'sagan-druyan') {
    // Two profiles + live EEG/EKG waveform
    ctx.fillStyle = hexWithAlpha(accentHex, 0.3);
    ctx.beginPath();
    ctx.arc(cx - 48, cy - 45, 34, 0, Math.PI * 2);
    ctx.arc(cx + 48, cy - 40, 32, 0, Math.PI * 2);
    ctx.fill();

    // EKG waveform across center
    ctx.strokeStyle = '#ffd1dc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let dx = 0; dx <= w - 40; dx += 8) {
      const px = x + 20 + dx;
      const t = dx / (w - 40);
      const spike = Math.abs(t - 0.5) < 0.04 ? -68 : Math.abs(t - 0.54) < 0.03 ? 42 : 0;
      const py = cy + 68 + Math.sin(dx * 0.18) * 10 + spike;
      if (dx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (kind === 'earth') {
    // Luminous blue planet Earth
    const earthGrad = ctx.createRadialGradient(cx - 30, cy - 30, 15, cx, cy, 115);
    earthGrad.addColorStop(0, '#8fe3ff');
    earthGrad.addColorStop(0.65, '#1d66b8');
    earthGrad.addColorStop(1, '#081b3b');
    ctx.fillStyle = earthGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 112, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(170, 230, 255, 0.8)';
    ctx.stroke();
  } else if (kind === 'dna') {
    // Double helix DNA motif
    for (let dy = -130; dy <= 130; dy += 16) {
      const x1 = cx + Math.sin(dy * 0.045) * 62;
      const x2 = cx - Math.sin(dy * 0.045) * 62;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(x1, cy + dy);
      ctx.lineTo(x2, cy + dy);
      ctx.stroke();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(x1, cy + dy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9ce7ff';
      ctx.beginPath();
      ctx.arc(x2, cy + dy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'tajmahal') {
    // Stylized Taj Mahal dome & minarets silhouette
    const baseY = cy + 95;
    ctx.fillStyle = hexWithAlpha(accentHex, 0.28);
    ctx.fillRect(cx - 100, baseY - 60, 200, 60);
    ctx.strokeRect(cx - 100, baseY - 60, 200, 60);
    // Central onion dome
    ctx.beginPath();
    ctx.arc(cx, baseY - 82, 46, Math.PI, 0);
    ctx.lineTo(cx + 46, baseY - 60);
    ctx.lineTo(cx - 46, baseY - 60);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Minarets
    [-125, -80, 72, 117].forEach((ox) => {
      ctx.fillRect(cx + ox, baseY - 120, 10, 120);
      ctx.strokeRect(cx + ox, baseY - 120, 10, 120);
    });
  } else {
    // Languages / Child Earth: concentric voice waveform rings
    for (let r = 34; r <= 136; r += 26) {
      ctx.strokeStyle = hexWithAlpha(accentHex, 1 - r / 170);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = HOLO_STYLE.cream;
    ctx.font = '700 26px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'child-earth' ? 'EARTH · CHILD' : '55 LANGUAGES', cx, cy + 8);
  }
}