/**
 * Reads the active Windy layer: its colour scale, its raw value at a point and how Windy
 * formats that value. Everything is looked up at call time, so it follows overlay, level,
 * model and metric changes.
 */
import { getLatLonInterpolator } from '@windy/interpolator';
import layers from '@windy/layers';
import { map } from '@windy/map';
import overlays from '@windy/overlays';
import store from '@windy/store';

import { normaliseGradient, sampleGradient } from './colorMath';

import type { Gradient, LL, RGBA } from './colorMath';

export type ScaleMode = 'current' | 'default';

/* Windy objects are typed loosely here on purpose: several of the members we use
   (renderParams, the private gradient fields) are not part of the public typings. */
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyObj = any;

export interface LayerInfo {
    overlayId: string;
    layerId: string;
    name: string;
    /** unit Windy displays the value in, e.g. °C, kt */
    unit: string;
    /** how the raw interpolated channels become one value */
    channel: 'vector' | 'blue' | 'red';
    /** whether the user customised this scale in Windy settings */
    customised: boolean;
    gradient: Gradient;
    colorIdent: string;
    overlay: AnyObj;
    color: AnyObj;
}

export interface Sample {
    lat: number;
    lon: number;
    /** raw interpolated channels */
    raw: number[] | null;
    /** value in the scale's raw units (K, m/s, ...) — what the colour scale is defined in */
    value: number | null;
    /** value in the user's display unit */
    display: number | null;
    displayText: string;
    /** Windy's own picker text for this point (tags stripped) */
    windyText: string;
    /** colour from our interpolation of the chosen scale */
    rgba: RGBA | null;
    /** colour Windy's precomputed table returns (current scale), for comparison */
    windyRgba: RGBA | null;
    lower: number;
    t: number;
    status: 'ok' | 'nodata' | 'offmap' | 'unsupported';
}

const getOverlay = (id: string): AnyObj => (overlays as AnyObj)[id];

export const getLayerInfo = (mode: ScaleMode): LayerInfo | null => {
    const overlayId = String(store.get('overlay'));
    const overlay = getOverlay(overlayId);
    if (!overlay) {
        return null;
    }
    const ids: string[] = overlay.layers || [overlayId];
    let layerId = overlayId;
    let layer: AnyObj = null;
    for (let i = ids.length - 1; i >= 0; i--) {
        const l = (layers as AnyObj)[ids[i]];
        if (l?.c) {
            layer = l;
            layerId = ids[i];
            break;
        }
    }
    const color: AnyObj = layer?.c || overlay.overlayColor;
    if (!color) {
        return null;
    }
    const defines: string[] = layer?.renderParams?.shaderDefines || [];
    const channel: LayerInfo['channel'] = defines.includes('VECTOR_SIZE')
        ? 'vector'
        : defines.includes('USE_BLUE_CHANNEL')
          ? 'blue'
          : 'red';
    const customised = !!(color.hasCustomColor?.() ?? color._customColorGradient);
    let src: unknown;
    if (mode === 'default') {
        src = color._defaultColorGradient || color._initialColorGradient;
    }
    if (!src) {
        src = color.getColorGradient?.();
    }
    let name = overlayId;
    try {
        name = overlay.getName?.() || overlayId;
    } catch {
        /* translation not ready */
    }
    let unit = '';
    try {
        const m = overlay.metric;
        unit = typeof m === 'string' ? m : '';
    } catch {
        /* no metric */
    }
    return {
        overlayId,
        layerId,
        name,
        unit,
        channel,
        customised,
        gradient: normaliseGradient(src),
        colorIdent: String(color.ident || layerId),
        overlay,
        color,
    };
};

const scalarOf = (raw: number[], channel: LayerInfo['channel']) =>
    channel === 'vector' ? Math.hypot(raw[0], raw[1]) : channel === 'blue' ? raw[2] : raw[0];

const stripTags = (html: string) =>
    html
        .replace(/<div class="iconfont"[^>]*>.*?<\/div>/g, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const dirFmt = (d: number) => `${Math.round(d)}°`;

/** Converts a raw value to the display unit (keeps 2 decimals). */
export const toDisplay = (info: LayerInfo, value: number): number => {
    try {
        const v = info.overlay.convertNumber(value, 2);
        return Number.isFinite(v) ? v : value;
    } catch {
        return value;
    }
};

export const displayText = (info: LayerInfo, value: number): string => {
    try {
        return String(info.overlay.convertValue(value));
    } catch {
        return value.toFixed(2);
    }
};

export const emptySample = (p: LL, status: Sample['status']): Sample => ({
    lat: p.lat,
    lon: p.lon,
    raw: null,
    value: null,
    display: null,
    displayText: '—',
    windyText: '',
    rgba: null,
    windyRgba: null,
    lower: -1,
    t: 0,
    status,
});

/** Windy's interpolator never settles for points outside the view, so guard it. */
const POINT_TIMEOUT = 2500;
const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T | 'timeout'> =>
    Promise.race([p, new Promise<'timeout'>(r => setTimeout(() => r('timeout'), ms))]);

const inView = (p: LL): boolean => {
    try {
        const b = map.getBounds();
        // try the longitude as given and shifted by ±360 (the view can cross the antimeridian)
        return [0, 360, -360].some(k => b.contains([p.lat, p.lon + k]));
    } catch {
        return true;
    }
};

/** Builds one interpolator for the current view and samples every point with it. */
export const samplePoints = async (points: LL[], info: LayerInfo): Promise<Sample[]> => {
    const got = await withTimeout(getLatLonInterpolator(), 8000);
    const interp = got === 'timeout' ? null : got;
    if (!interp) {
        return points.map(p => emptySample(p, 'unsupported'));
    }
    const out: Sample[] = [];
    for (const p of points) {
        if (!inView(p)) {
            out.push(emptySample(p, 'offmap'));
            continue;
        }
        let res: unknown;
        try {
            res = await withTimeout(interp({ lat: p.lat, lon: p.lon }), POINT_TIMEOUT);
            if (res === 'timeout') {
                res = null;
            }
        } catch {
            res = null;
        }
        if (res === -1) {
            out.push(emptySample(p, 'unsupported'));
            continue;
        }
        if (!Array.isArray(res)) {
            out.push(emptySample(p, res === null || res === undefined ? 'offmap' : 'nodata'));
            continue;
        }
        const raw = (res as number[]).map(Number);
        const value = scalarOf(raw, info.channel);
        if (!Number.isFinite(value)) {
            out.push(emptySample(p, 'nodata'));
            continue;
        }
        const g = sampleGradient(info.gradient, value);
        let windyRgba: RGBA | null = null;
        try {
            const w = info.color.RGBA(value);
            windyRgba = w ? ([w[0], w[1], w[2], w[3] ?? 255] as RGBA) : null;
        } catch {
            /* ignore */
        }
        let windyText = '';
        try {
            windyText = stripTags(info.overlay.createPickerHTML(raw, dirFmt));
        } catch {
            /* some overlays need more context */
        }
        out.push({
            lat: p.lat,
            lon: p.lon,
            raw,
            value,
            display: toDisplay(info, value),
            displayText: displayText(info, value),
            windyText,
            rgba: g.rgba,
            windyRgba,
            lower: g.lower,
            t: g.t,
            status: 'ok',
        });
    }
    return out;
};
