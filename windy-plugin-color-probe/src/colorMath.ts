/**
 * Pure colour / geometry helpers (no Windy imports, so they are easy to test).
 */

export type RGBA = [number, number, number, number];
/** Windy gradient format: [[value, [r, g, b, a]], ...] sorted by value */
export type Stop = [number, RGBA];
export type Gradient = Stop[];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Parses 'rgb(1,2,3)', 'rgba(1,2,3,0.5)', '#aabbcc' or an array into RGBA (alpha 0..255). */
export const parseColor = (c: unknown): RGBA => {
    if (Array.isArray(c)) {
        const [r = 0, g = 0, b = 0, a = 255] = c as number[];
        return [r, g, b, a];
    }
    if (typeof c === 'string') {
        const s = c.trim();
        if (s.startsWith('#')) {
            const h = s.length === 4 ? s.slice(1).replace(/./g, x => x + x) : s.slice(1);
            const n = parseInt(h.slice(0, 6), 16);
            const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
            return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
        }
        const m = s.match(/rgba?\(([^)]+)\)/i);
        if (m) {
            const p = m[1].split(',').map(x => parseFloat(x));
            const a = p.length > 3 ? (p[3] <= 1 ? Math.round(p[3] * 255) : p[3]) : 255;
            return [p[0], p[1], p[2], a];
        }
    }
    return [0, 0, 0, 255];
};

/** Normalises any Windy gradient (RGBA arrays or rgb() strings) and sorts it by value. */
export const normaliseGradient = (g: unknown): Gradient => {
    if (!Array.isArray(g)) {
        return [];
    }
    return (g as [number, unknown][])
        .filter(s => Array.isArray(s) && Number.isFinite(+s[0]))
        .map(s => [+s[0], parseColor(s[1])] as Stop)
        .sort((a, b) => a[0] - b[0]);
};

export interface GradientSample {
    rgba: RGBA;
    /** index of the lower stop (-1 = below the scale, n-1 = above it) */
    lower: number;
    /** position between the lower and upper stop, 0..1 */
    t: number;
}

/** Linear RGBA interpolation between the neighbouring stops (what Windy precomputes). */
export const sampleGradient = (g: Gradient, value: number): GradientSample => {
    const n = g.length;
    if (!n || !Number.isFinite(value)) {
        return { rgba: [0, 0, 0, 0], lower: -1, t: 0 };
    }
    if (value <= g[0][0]) {
        return { rgba: [...g[0][1]] as RGBA, lower: value < g[0][0] ? -1 : 0, t: 0 };
    }
    if (value >= g[n - 1][0]) {
        return { rgba: [...g[n - 1][1]] as RGBA, lower: n - 1, t: 0 };
    }
    let i = 0;
    while (i < n - 2 && value >= g[i + 1][0]) {
        i++;
    }
    const [v0, c0] = g[i];
    const [v1, c1] = g[i + 1];
    const t = v1 === v0 ? 0 : (value - v0) / (v1 - v0);
    return { rgba: lerpRGBA(c0, c1, t), lower: i, t };
};

export const lerpRGBA = (a: RGBA, b: RGBA, t: number): RGBA =>
    a.map((x, k) => Math.round(x + (b[k] - x) * t)) as RGBA;

/**
 * Windy-format stops covering [from, to]: the exact colour at both ends plus every
 * original stop that lies strictly between them. Ascending by value.
 */
export const subGradient = (g: Gradient, from: number, to: number): Gradient => {
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const out: Gradient = [[lo, sampleGradient(g, lo).rgba]];
    for (const s of g) {
        if (s[0] > lo && s[0] < hi) {
            out.push([s[0], [...s[1]] as RGBA]);
        }
    }
    if (hi > lo) {
        out.push([hi, sampleGradient(g, hi).rgba]);
    }
    return out;
};

const hex2 = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
export const toHex = (c: RGBA, withAlpha = false) =>
    `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}${withAlpha && c[3] < 255 ? hex2(c[3]) : ''}`;
export const toRgb = (c: RGBA) =>
    c[3] < 255
        ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${+(c[3] / 255).toFixed(2)})`
        : `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
export const toCss = (c: RGBA) => `rgba(${c[0]},${c[1]},${c[2]},${c[3] / 255})`;

export const toHsl = (c: RGBA): [number, number, number] => {
    const r = c[0] / 255;
    const g = c[1] / 255;
    const b = c[2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) {
            h = (g - b) / d + (g < b ? 6 : 0);
        } else if (max === g) {
            h = (b - r) / d + 2;
        } else {
            h = (r - g) / d + 4;
        }
        h *= 60;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
};
export const toHslString = (c: RGBA) => {
    const [h, s, l] = toHsl(c);
    return `hsl(${h}, ${s}%, ${l}%)`;
};

/** sRGB → CIE L*a*b* (D65) */
export const toLab = (c: RGBA): [number, number, number] => {
    const lin = (v: number) => {
        v /= 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const r = lin(c[0]);
    const g = lin(c[1]);
    const b = lin(c[2]);
    const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
    const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
    const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const fx = f(x);
    const fy = f(y);
    const fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
};

/** CIEDE2000 colour difference (≈1 = just noticeable, >10 = clearly different colours) */
export const deltaE2000 = (c1: RGBA, c2: RGBA): number => {
    const [L1, a1, b1] = toLab(c1);
    const [L2, a2, b2] = toLab(c2);
    const rad = Math.PI / 180;
    const C1 = Math.hypot(a1, b1);
    const C2 = Math.hypot(a2, b2);
    const Cm = (C1 + C2) / 2;
    const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
    const a1p = (1 + G) * a1;
    const a2p = (1 + G) * a2;
    const C1p = Math.hypot(a1p, b1);
    const C2p = Math.hypot(a2p, b2);
    const h = (b: number, a: number) => {
        const v = Math.atan2(b, a) / rad;
        return v < 0 ? v + 360 : v;
    };
    const h1p = C1p === 0 ? 0 : h(b1, a1p);
    const h2p = C2p === 0 ? 0 : h(b2, a2p);
    const dLp = L2 - L1;
    const dCp = C2p - C1p;
    let dhp = 0;
    if (C1p * C2p !== 0) {
        dhp = h2p - h1p;
        if (dhp > 180) {
            dhp -= 360;
        } else if (dhp < -180) {
            dhp += 360;
        }
    }
    const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);
    const Lmp = (L1 + L2) / 2;
    const Cmp = (C1p + C2p) / 2;
    let hmp = h1p + h2p;
    if (C1p * C2p !== 0) {
        hmp = Math.abs(h1p - h2p) > 180 ? (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2 : (h1p + h2p) / 2;
    }
    const T =
        1 -
        0.17 * Math.cos((hmp - 30) * rad) +
        0.24 * Math.cos(2 * hmp * rad) +
        0.32 * Math.cos((3 * hmp + 6) * rad) -
        0.2 * Math.cos((4 * hmp - 63) * rad);
    const dTheta = 30 * Math.exp(-(((hmp - 275) / 25) ** 2));
    const Rc = 2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7));
    const Sl = 1 + (0.015 * (Lmp - 50) ** 2) / Math.sqrt(20 + (Lmp - 50) ** 2);
    const Sc = 1 + 0.045 * Cmp;
    const Sh = 1 + 0.015 * Cmp * T;
    const Rt = -Math.sin(2 * dTheta * rad) * Rc;
    return Math.sqrt(
        (dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh),
    );
};

/** Readable text colour (black/white) on top of the given background */
export const textOn = (c: RGBA) =>
    0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 140 ? '#111' : '#fff';

/* ---------- geometry ---------- */

export interface LL {
    lat: number;
    lon: number;
}
const R = 6371.0088;
const rad = Math.PI / 180;

export const distanceKm = (a: LL, b: LL) => {
    const dLat = (b.lat - a.lat) * rad;
    const dLon = (b.lon - a.lon) * rad;
    const h =
        Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Initial great-circle bearing A → B, degrees from north */
export const bearingDeg = (a: LL, b: LL) => {
    const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
    const x =
        Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
        Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
    return (Math.atan2(y, x) / rad + 360) % 360;
};

export const compass = (deg: number) =>
    ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][
        Math.round(deg / 22.5) % 16
    ];

/** n+1 points along the great circle A → B (inclusive) */
export const greatCirclePoints = (a: LL, b: LL, n: number): LL[] => {
    const f1 = a.lat * rad;
    const l1 = a.lon * rad;
    const f2 = b.lat * rad;
    const l2 = b.lon * rad;
    const d = distanceKm(a, b) / R;
    if (d < 1e-9) {
        return Array.from({ length: n + 1 }, () => ({ ...a }));
    }
    const out: LL[] = [];
    for (let i = 0; i <= n; i++) {
        const f = i / n;
        const A = Math.sin((1 - f) * d) / Math.sin(d);
        const B = Math.sin(f * d) / Math.sin(d);
        const x = A * Math.cos(f1) * Math.cos(l1) + B * Math.cos(f2) * Math.cos(l2);
        const y = A * Math.cos(f1) * Math.sin(l1) + B * Math.cos(f2) * Math.sin(l2);
        const z = A * Math.sin(f1) + B * Math.sin(f2);
        out.push({ lat: Math.atan2(z, Math.hypot(x, y)) / rad, lon: Math.atan2(y, x) / rad });
    }
    return out;
};

/**
 * Parses typed coordinates: "17.38, 78.46", "17.38 78.46", "17.38N 78.46E",
 * "33.9S, 151.2E", "17°23'02\"N 78°27'30\"E". Returns null when it cannot.
 */
export const parseLatLon = (text: string): LL | null => {
    const s = text.trim().toUpperCase().replace(/[′’]/g, "'").replace(/[″”]/g, '"');
    if (!s) {
        return null;
    }
    const part = /(-?\d+(?:\.\d+)?)\s*°?\s*(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?([NSEW])?/g;
    const found: { v: number; h: string }[] = [];
    let m: RegExpExecArray | null;
    while ((m = part.exec(s)) && found.length < 2) {
        if (m[0] === '') {
            part.lastIndex++;
            continue;
        }
        let v = Math.abs(parseFloat(m[1])) + (m[2] ? parseFloat(m[2]) / 60 : 0) + (m[3] ? parseFloat(m[3]) / 3600 : 0);
        if (m[1].startsWith('-') || m[4] === 'S' || m[4] === 'W') {
            v = -v;
        }
        found.push({ v, h: m[4] || '' });
    }
    if (found.length !== 2) {
        return null;
    }
    let [a, b] = found;
    // "78E 17N" → swap to lat, lon
    if ((a.h === 'E' || a.h === 'W') && (b.h === 'N' || b.h === 'S' || !b.h)) {
        [a, b] = [b, a];
    }
    if (Math.abs(a.v) > 90 || Math.abs(b.v) > 360) {
        return null;
    }
    return { lat: a.v, lon: b.v > 180 ? b.v - 360 : b.v };
};

export const fmtLat =(v: number) => `${Math.abs(v).toFixed(3)}°${v >= 0 ? 'N' : 'S'}`;
export const fmtLon = (v: number) => {
    const w = ((((v + 180) % 360) + 360) % 360) - 180;
    return `${Math.abs(w).toFixed(3)}°${w >= 0 ? 'E' : 'W'}`;
};

/** Degrees-minutes-seconds, e.g. 17°23'02"N */
export const fmtDms = (v: number, pos: string, neg: string) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    const mf = (a - d) * 60;
    const m = Math.floor(mf);
    const s = Math.round((mf - m) * 60);
    const [mm, ss] = s === 60 ? [m + 1, 0] : [m, s];
    return `${d}°${String(mm).padStart(2, '0')}'${String(ss).padStart(2, '0')}"${v >= 0 ? pos : neg}`;
};
