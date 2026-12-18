/**
 * Canvas drawings for the panel: scale legend, colour ramps and the A→B transect.
 */
import { lerpRGBA, sampleGradient, toCss } from './colorMath';

import type { Gradient, RGBA } from './colorMath';

const prep = (cv: HTMLCanvasElement) => {
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth || 300;
    const h = cv.clientHeight || 20;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d') as CanvasRenderingContext2D;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
};

const checker = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#777';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#999';
    for (let x = 0; x < w; x += 6) {
        for (let y = (x / 6) % 2 ? 6 : 0; y < h; y += 12) {
            ctx.fillRect(x, y, 6, 6);
        }
    }
};

export interface Marker {
    value: number;
    label: string;
    color: string;
}

/** Whole scale from the first to the last stop, with stop ticks and A/B markers. */
export const drawLegend = (cv: HTMLCanvasElement, g: Gradient, markers: Marker[]) => {
    const { ctx, w, h } = prep(cv);
    if (g.length < 2) {
        return;
    }
    const lo = g[0][0];
    const hi = g[g.length - 1][0];
    const bandH = h - 10;
    checker(ctx, w, bandH);
    for (let x = 0; x < w; x++) {
        ctx.fillStyle = toCss(sampleGradient(g, lo + ((hi - lo) * (x + 0.5)) / w).rgba);
        ctx.fillRect(x, 0, 1, bandH);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const s of g) {
        const x = ((s[0] - lo) / (hi - lo)) * (w - 1);
        ctx.fillRect(Math.round(x), bandH, 1, 3);
    }
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    for (const m of markers) {
        const x = Math.min(w - 1, Math.max(0, ((m.value - lo) / (hi - lo)) * (w - 1)));
        ctx.fillStyle = '#000';
        ctx.fillRect(x - 1.5, 0, 3, bandH);
        ctx.fillStyle = m.color;
        ctx.fillRect(x - 0.5, 0, 1, bandH);
        ctx.fillStyle = '#fff';
        ctx.fillText(m.label, Math.min(w - 5, Math.max(5, x)), h - 0.5);
    }
};

/** Ramp of the scale between two values (left = A, right = B), with crossed stops ticked. */
export const drawScaleRamp = (cv: HTMLCanvasElement, g: Gradient, a: number, b: number) => {
    const { ctx, w, h } = prep(cv);
    checker(ctx, w, h);
    for (let x = 0; x < w; x++) {
        ctx.fillStyle = toCss(sampleGradient(g, a + ((b - a) * (x + 0.5)) / w).rgba);
        ctx.fillRect(x, 0, 1, h);
    }
    if (a === b) {
        return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    for (const s of g) {
        const f = (s[0] - a) / (b - a);
        if (f > 0 && f < 1) {
            const x = Math.round(f * (w - 1));
            ctx.fillRect(x, 0, 1, 4);
            ctx.fillRect(x, h - 4, 1, 4);
        }
    }
};

/** Straight RGB blend from colour A to colour B. */
export const drawBlend = (cv: HTMLCanvasElement, a: RGBA, b: RGBA) => {
    const { ctx, w, h } = prep(cv);
    checker(ctx, w, h);
    for (let x = 0; x < w; x++) {
        ctx.fillStyle = toCss(lerpRGBA(a, b, (x + 0.5) / w));
        ctx.fillRect(x, 0, 1, h);
    }
};

export interface TransectPoint {
    /** display-unit value, null = no data */
    v: number | null;
    rgba: RGBA | null;
}

/** Colour band of the actual map colours along A→B plus the value profile. */
export const drawTransect = (cv: HTMLCanvasElement, pts: TransectPoint[], distKm: number, unit: string) => {
    const { ctx, w, h } = prep(cv);
    const n = pts.length;
    if (n < 2) {
        return;
    }
    const bandH = 14;
    const padL = 34;
    const padR = 6;
    const top = bandH + 8;
    const bottom = h - 14;
    const pw = w - padL - padR;

    const vals = pts.map(p => p.v).filter((v): v is number => v !== null);
    // colour band
    for (let i = 0; i < n; i++) {
        const x0 = padL + (pw * i) / (n - 1) - pw / (n - 1) / 2;
        const p = pts[i];
        ctx.fillStyle = p.rgba ? toCss(p.rgba) : 'rgba(128,128,128,0.25)';
        ctx.fillRect(Math.max(padL, x0), 0, pw / (n - 1) + 1, bandH);
    }
    ctx.font = 'bold 9px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText('A', padL - 4, 10);
    ctx.textAlign = 'left';
    if (!vals.length) {
        ctx.fillText('no data along the line (zoom out so A and B are both on screen)', padL, top + 20);
        return;
    }
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    if (hi - lo < 1e-6) {
        lo -= 1;
        hi += 1;
    }
    const pad = (hi - lo) * 0.08;
    lo -= pad;
    hi += pad;
    const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);

    // grid + labels
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.font = '9px sans-serif';
    for (let k = 0; k <= 3; k++) {
        const v = lo + ((hi - lo) * k) / 3;
        const yy = Math.round(y(v)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(padL, yy);
        ctx.lineTo(w - padR, yy);
        ctx.stroke();
        ctx.fillText(v.toFixed(Math.abs(hi - lo) < 5 ? 1 : 0), padL - 3, yy + 3);
    }
    ctx.textAlign = 'left';
    ctx.fillText(unit, 2, top - 2);
    ctx.textAlign = 'center';
    for (const f of [0, 0.5, 1]) {
        ctx.fillText(`${Math.round(distKm * f)} km`, padL + pw * f - (f === 1 ? 14 : f === 0 ? -14 : 0), h - 2);
    }

    // profile: segments coloured by the map colour at each sample
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    for (let i = 1; i < n; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        if (p0.v === null || p1.v === null) {
            continue;
        }
        const x0 = padL + (pw * (i - 1)) / (n - 1);
        const x1 = padL + (pw * i) / (n - 1);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, y(p0.v));
        ctx.lineTo(x1, y(p1.v));
        ctx.stroke();
        ctx.strokeStyle = p1.rgba ? toCss([p1.rgba[0], p1.rgba[1], p1.rgba[2], 255]) : '#fff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
    }
};
