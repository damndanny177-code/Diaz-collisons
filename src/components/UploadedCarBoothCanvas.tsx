import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_WHITE_BOOTH_IMAGE } from '../data/presets';
import type { FinishType } from '../types/autobody';

export type BoothCompositeStage = 'scuff' | 'bondo' | 'primer' | 'basecoat' | 'clearcoat';

interface UploadedCarBoothCanvasProps {
  carImageSrc: string;
  paintHex: string;
  finishType: FinishType;
  detectedPaintHex?: string;
  vehicleBox2d?: [number, number, number, number];
  vehicleOutline?: Array<{ x: number; y: number }>;
  stageMode?: BoothCompositeStage;
  splitPercent?: number; // 0..100: left side shows stage/new paint, right side shows original uploaded car
  metallicFlake?: number; // 0..1
  clearcoatGloss?: number; // 0..1
  carScale?: number; // 0.6..1.25
  floorOffsetY?: number; // -60..60 px
  mirrorX?: boolean;
  maskMode?: 'cutout' | 'full';
  tintStrength?: number; // 0..1
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [200, 40, 30];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function rgbToHue(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

export function UploadedCarBoothCanvas({
  carImageSrc,
  paintHex,
  finishType,
  detectedPaintHex,
  vehicleBox2d,
  vehicleOutline,
  stageMode = 'clearcoat',
  splitPercent = 100,
  metallicFlake = 0.45,
  clearcoatGloss = 0.95,
  carScale = 1.0,
  floorOffsetY = 0,
  mirrorX = false,
  maskMode = 'cutout',
  tintStrength = 1.0,
  onCanvasReady,
}: UploadedCarBoothCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boothImgRef = useRef<HTMLImageElement | null>(null);
  const carImgRef = useRef<HTMLImageElement | null>(null);

  const [boothLoaded, setBoothLoaded] = useState(false);
  const [carLoaded, setCarLoaded] = useState(false);

  // Load empty white chamfered spray booth once
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      boothImgRef.current = img;
      setBoothLoaded(true);
    };
    img.src = EMPTY_WHITE_BOOTH_IMAGE;
  }, []);

  // Load uploaded / selected vehicle photo whenever carImageSrc changes
  useEffect(() => {
    setCarLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      carImgRef.current = img;
      setCarLoaded(true);
    };
    img.src = carImageSrc;
  }, [carImageSrc]);

  const compositeBooth = useCallback(() => {
    const canvas = canvasRef.current;
    const boothImg = boothImgRef.current;
    const carImg = carImgRef.current;
    if (!canvas || !boothImg || !carImg) return;

    const W = 1280;
    const H = 720;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // 1. Draw the empty white chamfered spray booth room
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(boothImg, 0, 0, W, H);

    // 2. Determine source vehicle crop box in pixel space
    const imgW = carImg.naturalWidth || carImg.width || 1280;
    const imgH = carImg.naturalHeight || carImg.height || 720;

    const hasOutline = Array.isArray(vehicleOutline) && vehicleOutline.length >= 6;
    const box = vehicleBox2d && vehicleBox2d.length === 4 ? vehicleBox2d : [60, 60, 940, 940];
    const [yminN, xminN, ymaxN, xmaxN] = box;

    // Pad slightly around detected vehicle box so tires/mirrors never clip
    const padX = Math.max(20, (xmaxN - xminN) * 0.04);
    const padY = Math.max(20, (ymaxN - yminN) * 0.04);
    const sx = Math.max(0, Math.floor(((xminN - padX) / 1000) * imgW));
    const sy = Math.max(0, Math.floor(((yminN - padY) / 1000) * imgH));
    const sw = Math.max(10, Math.min(imgW - sx, Math.ceil(((xmaxN - xminN + padX * 2) / 1000) * imgW)));
    const sh = Math.max(10, Math.min(imgH - sy, Math.ceil(((ymaxN - yminN + padY * 2) / 1000) * imgH)));

    // Target placement inside the white spray booth bay floor
    // Bay floor center is around x=0.49*W, tires rest around y=0.79*H
    const maxBayW = W * 0.64 * carScale;
    const maxBayH = H * 0.50 * carScale;
    const aspect = sw / sh;
    let drawW = maxBayW;
    let drawH = drawW / aspect;
    if (drawH > maxBayH) {
      drawH = maxBayH;
      drawW = drawH * aspect;
    }

    const dx = Math.round(W * 0.49 - drawW / 2);
    const dy = Math.round(H * 0.80 - drawH + floorOffsetY);

    // 3. Soft grounded underbody contact shadow directly on the booth concrete tire tracks
    ctx.save();
    const shadowCx = dx + drawW / 2;
    const shadowCy = dy + drawH * 0.94;
    const shadowGrad = ctx.createRadialGradient(
      shadowCx,
      shadowCy,
      drawW * 0.12,
      shadowCx,
      shadowCy,
      drawW * 0.56
    );
    shadowGrad.addColorStop(0, 'rgba(10, 14, 20, 0.72)');
    shadowGrad.addColorStop(0.55, 'rgba(10, 14, 20, 0.36)');
    shadowGrad.addColorStop(1, 'rgba(10, 14, 20, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(shadowCx, shadowCy, drawW * 0.54, drawH * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Offscreen buffer for isolating the uploaded car + applying paint/stage shader
    const carCanvas = document.createElement('canvas');
    carCanvas.width = Math.max(1, Math.round(drawW));
    carCanvas.height = Math.max(1, Math.round(drawH));
    const cCtx = carCanvas.getContext('2d', { willReadFrequently: true });
    if (!cCtx) return;

    const cW = carCanvas.width;
    const cH = carCanvas.height;

    cCtx.save();
    if (mirrorX) {
      cCtx.translate(cW, 0);
      cCtx.scale(-1, 1);
    }

    if (maskMode === 'cutout') {
      // Clip smoothly to AI polygon outline if available, or rounded ellipse-rect frame
      cCtx.beginPath();
      if (hasOutline && vehicleOutline) {
        vehicleOutline.forEach((pt, idx) => {
          const px = ((pt.x / 1000) * imgW - sx) * (cW / sw);
          const py = ((pt.y / 1000) * imgH - sy) * (cH / sh);
          if (idx === 0) cCtx.moveTo(px, py);
          else cCtx.lineTo(px, py);
        });
        cCtx.closePath();
      } else {
        cCtx.roundRect(cW * 0.03, cH * 0.04, cW * 0.94, cH * 0.92, Math.min(cW, cH) * 0.08);
      }
      cCtx.filter = 'none';
      cCtx.clip();
    }

    cCtx.drawImage(carImg, sx, sy, sw, sh, 0, 0, cW, cH);
    cCtx.restore();

    // 5. Pixel processing: clean border background keying + live paint / Bondo / Clearcoat shader
    const imgData = cCtx.getImageData(0, 0, cW, cH);
    const data = imgData.data;

    // Sample edge/sky/corner pixels of the cropped vehicle frame for subtle outer background suppression
    const samples: Array<[number, number, number]> = [];
    const samplePts: Array<[number, number]> = [
      [Math.floor(cW * 0.04), Math.floor(cH * 0.04)],
      [Math.floor(cW * 0.5), Math.floor(cH * 0.03)],
      [Math.floor(cW * 0.96), Math.floor(cH * 0.04)],
      [Math.floor(cW * 0.03), Math.floor(cH * 0.3)],
      [Math.floor(cW * 0.97), Math.floor(cH * 0.3)],
    ];
    for (const [px, py] of samplePts) {
      const i = (py * cW + px) * 4;
      if (data[i + 3] > 200) {
        samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }

    const [targetR, targetG, targetB] = hexToRgb(paintHex);
    const [origR, origG, origB] = detectedPaintHex
      ? hexToRgb(detectedPaintHex)
      : [180, 185, 192];
    const origHsl = rgbToHue(origR, origG, origB);
    const isOrigNeutral = origHsl.s < 0.22;

    const splitCarX = Math.round(((splitPercent / 100) * W) - dx);
    const isMatte = finishType === 'Satin Matte';
    const isPearl = finishType === 'Tri-Coat Pearl';
    const targetLuma = (0.299 * targetR + 0.587 * targetG + 0.114 * targetB) / 255;

    for (let y = 0; y < cH; y++) {
      const ny = y / cH;
      for (let x = 0; x < cW; x++) {
        const idx = (y * cW + x) * 4;
        const alpha = data[idx + 3];
        if (alpha === 0) continue;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Edge feathering + background color keying in cutout mode around outer 18% rim
        if (maskMode === 'cutout') {
          const nx = x / cW;
          const edgeDist = Math.min(nx, 1 - nx, ny, 1 - ny);
          if (edgeDist < 0.035) {
            data[idx + 3] = Math.round(alpha * (edgeDist / 0.035));
          }
          // Suppress leftover sky/backdrop tint near upper corners/edges
          if (!hasOutline && (ny < 0.28 || nx < 0.12 || nx > 0.88)) {
            for (const [sr, sg, sb] of samples) {
              if (colorDist(r, g, b, sr, sg, sb) < 34 && ny < 0.72) {
                data[idx + 3] = Math.round(data[idx + 3] * 0.12);
                break;
              }
            }
          }
        }

        // Only tint pixels on the left of the split slider
        if (x > splitCarX || tintStrength <= 0.02) continue;

        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const pxHsl = rgbToHue(r, g, b);

        // Identify car bodywork vs. black tires/grilles/glass/bright lamps
        if (luma < 0.14 || luma > 0.96) continue;

        let isBodyPaint = false;
        if (isOrigNeutral) {
          // Silver / white / gray / black vehicles have low chroma across painted panels
          isBodyPaint = pxHsl.s < 0.24 && luma > 0.20;
        } else {
          // Colored cars: match pixels close to detected hue OR highlighted neutral reflections on paint
          let hueDiff = Math.abs(pxHsl.h - origHsl.h);
          if (hueDiff > 180) hueDiff = 360 - hueDiff;
          isBodyPaint = (hueDiff < 42 && pxHsl.s > 0.14) || (pxHsl.s < 0.18 && luma > 0.72);
        }

        if (!isBodyPaint) continue;

        // Stage override (bondo, primer, scuff, basecoat, clearcoat)
        let shadeR = targetR;
        let shadeG = targetG;
        let shadeB = targetB;
        let glossFactor = isMatte ? 0.25 : clearcoatGloss;

        if (stageMode === 'bondo') {
          // Show sculpted tan Bondo/filler patch near center/front fender area
          const patchDist = Math.hypot((x / cW - 0.38) * 1.4, (y / cH - 0.58) * 1.8);
          if (patchDist < 0.24) {
            shadeR = 216;
            shadeG = 176;
            shadeB = 134;
            glossFactor = 0.05;
          } else if (patchDist < 0.36) {
            shadeR = 165;
            shadeG = 172;
            shadeB = 180;
            glossFactor = 0.08;
          }
        } else if (stageMode === 'primer') {
          shadeR = 122;
          shadeG = 128;
          shadeB = 138;
          glossFactor = 0.12;
        } else if (stageMode === 'scuff') {
          glossFactor = 0.08;
        } else if (stageMode === 'basecoat') {
          glossFactor = 0.22;
        }

        const curve = Math.pow(luma, targetLuma < 0.32 ? 1.22 : 0.96);
        const hash = ((x * 73856093) ^ (y * 19349663)) & 255;
        const flake =
          stageMode === 'clearcoat' && metallicFlake > 0.1 && hash > 205
            ? ((hash - 205) / 50) * metallicFlake * 28 * luma
            : 0;
        const pearlShift = isPearl && luma > 0.65 ? (luma - 0.65) * 32 : 0;

        let outR = shadeR * curve + flake + pearlShift;
        let outG = shadeG * curve + flake;
        let outB = shadeB * curve + flake + pearlShift;

        if (glossFactor > 0.35 && luma > 0.74) {
          const spec = Math.pow((luma - 0.74) / 0.26, 1.35) * glossFactor * 0.85;
          outR = outR * (1 - spec) + r * spec;
          outG = outG * (1 - spec) + g * spec;
          outB = outB * (1 - spec) + b * spec;
        }

        const mix = Math.max(0, Math.min(1, tintStrength));
        data[idx] = Math.max(0, Math.min(255, Math.round(r * (1 - mix) + outR * mix)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * (1 - mix) + outG * mix)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * (1 - mix) + outB * mix)));
      }
    }

    cCtx.putImageData(imgData, 0, 0);

    // 6. Composite the isolated/recolored uploaded car onto the white chamfered spray booth
    ctx.save();
    ctx.drawImage(carCanvas, dx, dy);
    ctx.restore();

    // 7. Split compare vertical line when splitPercent < 99
    if (splitPercent > 2 && splitPercent < 98) {
      const lineX = Math.round((splitPercent / 100) * W);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(lineX, 0);
      ctx.lineTo(lineX, H);
      ctx.stroke();
    }

    onCanvasReady?.(canvas);
  }, [
    carImageSrc,
    paintHex,
    finishType,
    detectedPaintHex,
    vehicleBox2d,
    vehicleOutline,
    stageMode,
    splitPercent,
    metallicFlake,
    clearcoatGloss,
    carScale,
    floorOffsetY,
    mirrorX,
    maskMode,
    tintStrength,
    onCanvasReady,
  ]);

  useEffect(() => {
    if (boothLoaded && carLoaded) {
      compositeBooth();
    }
  }, [boothLoaded, carLoaded, compositeBooth]);

  return (
    <div className="relative w-full h-full bg-slate-950">
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover block"
        aria-label="Uploaded vehicle inside white chamfered spray booth"
      />
      {(!boothLoaded || !carLoaded) && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-xs font-mono text-slate-300">
          Placing vehicle inside white spray booth...
        </div>
      )}
    </div>
  );
}
