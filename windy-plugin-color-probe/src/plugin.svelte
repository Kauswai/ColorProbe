<div class="plugin__mobile-header">{title}</div>
<section class="plugin__content cp">
    <div class="plugin__title plugin__title--chevron-back" on:click={() => bcast.emit('rqstOpen', 'menu')}>
        {title}
    </div>

    <!-- layer + scale -->
    <div class="cp__layer">
        <div class="cp__layer-row">
            <span class="cp__layer-name">{info ? info.name : 'No colour layer'}</span>
            {#if info}
                <span class="cp__muted size-xs">
                    {info.unit ? `${info.unit} · ` : ''}scale “{info.colorIdent}”{info.channel === 'vector'
                        ? ' · speed of u/v'
                        : ''}
                </span>
            {/if}
        </div>
        <div class="cp__layer-row">
            <label class="size-xs">
                Scale
                <select bind:value={scaleMode} on:change={refreshAll}>
                    <option value="default">Windy default (not customised)</option>
                    <option value="current">Windy as displayed (incl. your custom colours)</option>
                </select>
            </label>
            <button class="cp__btn" title="Read the values again" on:click={refreshAll}>↻</button>
        </div>
        {#if info?.customised}
            <div class="cp__note size-xs">
                You have customised this scale in Windy.
                {scaleMode === 'default'
                    ? 'Colours below use the original Windy scale, so they can differ from the map.'
                    : 'Colours below follow your custom scale, as on the map.'}
            </div>
        {/if}
        <canvas class="cp__legend" bind:this={legendCv}></canvas>
        {#if info && info.gradient.length}
            <div class="cp__legend-ends size-xs cp__muted">
                <span>{fmtStopValue(info.gradient[0][0])}</span>
                <span>{info.gradient.length} stops</span>
                <span>{fmtStopValue(info.gradient[info.gradient.length - 1][0])}</span>
            </div>
        {/if}
    </div>

    <!-- picker target -->
    <div class="cp__target">
        <span class="size-xs">Picker sets</span>
        <div class="cp__seg">
            {#each targets as t}
                <button class:cp__seg--on={target === t.id} title={t.hint} on:click={() => setTarget(t.id)}>
                    {t.label}
                </button>
            {/each}
        </div>
    </div>
    <div class="cp__hint size-xs">
        Click the map to place Windy's picker{target === 'auto' ? ' — the first click sets A, the next sets B, then they alternate' : ` — it sets point ${target}`}.
        You can also drag the A / B pins.
    </div>

    <!-- points -->
    {#each ['A', 'B'] as slot (slot)}
        {@const s = slot === 'A' ? sA : sB}
        <div class="cp__card" class:cp__card--empty={!s}>
            <div class="cp__card-head">
                <span class="cp__pin cp__pin--{slot.toLowerCase()}">{slot}</span>
                {#if s}
                    <span class="cp__coords" title="Latitude, longitude">
                        {fmtLat(s.lat)}, {fmtLon(s.lon)}
                    </span>
                    <button class="cp__btn cp__btn--sm" title="Copy coordinates" on:click={() => copy(`${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`)}>⧉</button>
                    <button class="cp__btn cp__btn--sm" title="Centre the map here" on:click={() => centre(s)}>⌖</button>
                    <button class="cp__btn cp__btn--sm" title="Remove point {slot}" on:click={() => clearPoint(slot)}>✕</button>
                {:else}
                    <span class="cp__muted size-s">not set — place the picker or type coordinates</span>
                {/if}
            </div>
            <form class="cp__input" on:submit|preventDefault={() => applyTyped(slot)}>
                <input
                    type="text"
                    placeholder="lat, lon  e.g. 17.38, 78.46 or 33.9S 151.2E"
                    bind:value={typed[slot]}
                    class:cp__input--bad={typedBad[slot]}
                    on:input={() => (typedBad[slot] = false)}
                />
                <button class="cp__btn cp__btn--sm" type="submit" title="Set point {slot} to these coordinates">Set {slot}</button>
            </form>
            {#if s}
                <div class="cp__dms size-xs cp__muted">{fmtDms(s.lat, 'N', 'S')} {fmtDms(s.lon, 'E', 'W')} · {s.lat.toFixed(5)}, {s.lon.toFixed(5)}</div>
                {#if s.status === 'ok' && s.rgba}
                    <div class="cp__color">
                        <div class="cp__swatch" style="background:{toCss(s.rgba)};color:{textOn(s.rgba)}">
                            <b>{toHex(s.rgba)}</b>
                            <span>{s.displayText}</span>
                        </div>
                        <table class="cp__table size-xs">
                            <tr><th>Value</th><td>{s.displayText}{info?.unit && s.display !== null ? ` (${s.display.toFixed(2)})` : ''}</td></tr>
                            <tr><th>Scale units</th><td>{fmtStopValue(s.value ?? 0)}</td></tr>
                            {#if s.windyText && s.windyText !== s.displayText}
                                <tr><th>Windy picker</th><td>{s.windyText}</td></tr>
                            {/if}
                            <tr>
                                <th>RGB</th>
                                <td class="cp__copyable" on:click={() => s?.rgba && copy(toRgb(s.rgba))}>{toRgb(s.rgba)}</td>
                            </tr>
                            <tr>
                                <th>HEX</th>
                                <td class="cp__copyable" on:click={() => s?.rgba && copy(toHex(s.rgba))}>{toHex(s.rgba)}</td>
                            </tr>
                            <tr>
                                <th>HSL</th>
                                <td class="cp__copyable" on:click={() => s?.rgba && copy(toHslString(s.rgba))}>{toHslString(s.rgba)}</td>
                            </tr>
                            <tr>
                                <th>Windy RGBA</th>
                                <td class="cp__copyable" on:click={() => s?.rgba && copy(JSON.stringify(s.rgba))}>[{s.rgba.join(',')}]</td>
                            </tr>
                            {#if info && s.value !== null}
                                <tr><th>On scale</th><td>{stopText(s)}</td></tr>
                            {/if}
                            {#if s.windyRgba && scaleMode === 'current' && deltaE2000(s.windyRgba, s.rgba) > 2}
                                <tr><th>Map table</th><td>{toHex(s.windyRgba)} (Windy's precomputed colour)</td></tr>
                            {/if}
                        </table>
                    </div>
                {:else}
                    <div class="cp__note size-s">{statusText(s.status)}</div>
                {/if}
            {/if}
        </div>
    {/each}

    <!-- gradient -->
    {#if okA && okB && sA && sB && sA.rgba && sB.rgba && sA.value !== null && sB.value !== null && info}
        <div class="cp__grad">
            <div class="cp__section cp__section--row">
                <span>Gradient A → B</span>
                <button class="cp__btn cp__btn--sm" title="Swap A and B" on:click={swap}>⇄ swap</button>
            </div>
            <div class="cp__headline">
                <div class="cp__headline-label size-xs">{info.name} gradient</div>
                <div class="cp__headline-value">{signed(per100)} {info.unit} / 100 km</div>
                <div class="size-xs cp__muted">
                    {sA.displayText} at A → {sB.displayText} at B over {distKm.toFixed(1)} km
                    ({Math.abs(per100) < 1e-9 ? 'no change' : dDisplay > 0 ? `${info.name.toLowerCase()} rises towards B` : `${info.name.toLowerCase()} falls towards B`})
                </div>
            </div>
            <table class="cp__table cp__table--wide size-xs">
                <tr><th>Change</th><td><b>{signed(dDisplay)} {info.unit}</b> ({fmtStopValue(sA.value)} → {fmtStopValue(sB.value)})</td></tr>
                <tr><th>Distance</th><td>{distKm.toFixed(1)} km · bearing {bearing.toFixed(0)}° {compass(bearing)}</td></tr>
                <tr><th>Per km / per degree</th><td>{distKm > 0 ? `${signed(dDisplay / distKm)} ${info.unit}/km · ${signed((dDisplay / distKm) * 111.195)} ${info.unit}/° of arc` : '—'}</td></tr>
                {#if transect.length && tVals.length > 1}
                    <tr><th>Steepest part</th><td>{signed(steepest)} {info.unit} / 100 km along the line</td></tr>
                {/if}
                <tr>
                    <th>Colour difference</th>
                    <td>ΔE₀₀ {dE.toFixed(1)} — {dEText(dE)}</td>
                </tr>
                <tr><th>Stops crossed</th><td>{crossed.length ? crossed.map(fmtStopValue).join(', ') : 'none (A and B lie between the same two stops)'}</td></tr>
                {#if transect.length}
                    <tr><th>Along the line</th><td>min {fmtNum(tMin)} · max {fmtNum(tMax)} {info.unit}{tMissing ? ` · ${tMissing} samples without data` : ''}</td></tr>
                {/if}
            </table>

            <div class="cp__strip-label size-xs">Windy scale from A's value to B's value (ticks = scale stops)</div>
            <canvas class="cp__strip" bind:this={rampCv}></canvas>
            <div class="cp__strip-label size-xs">Straight RGB blend of colour A → colour B</div>
            <canvas class="cp__strip" bind:this={blendCv}></canvas>
            <div class="cp__mid size-xs">
                <span>Midpoint value {fmtNum((dispA + dispB) / 2)} {info.unit}:</span>
                <span class="cp__chip" style="background:{toCss(midScale)}" title="On the scale"></span>{toHex(midScale)}
                <span class="cp__muted">vs blend</span>
                <span class="cp__chip" style="background:{toCss(midBlend)}"></span>{toHex(midBlend)}
            </div>

            <div class="cp__strip-label size-xs">
                Transect: actual map colours and values along the great circle A → B
                {#if busy}<span class="cp__muted">(sampling…)</span>{/if}
            </div>
            <canvas class="cp__transect" bind:this={transectCv}></canvas>

            <div class="cp__section">Colour stops between A and B</div>
            <div class="cp__export-opts size-xs">
                <label><input type="radio" bind:group={exportUnits} value="raw" /> scale units (as in Windy's config)</label>
                <label><input type="radio" bind:group={exportUnits} value="display" /> {info.unit || 'display units'}</label>
            </div>
            <pre class="cp__code">{exportJson}</pre>
            <div class="cp__actions">
                <button class="cp__btn" on:click={() => copy(exportJson)}>Copy stops</button>
                <button class="cp__btn" on:click={() => copy(cssGradient)}>Copy CSS gradient</button>
                <button class="cp__btn" on:click={() => copy(fullScaleJson)}>Copy full scale</button>
            </div>
        </div>
    {:else if sA && sB}
        <div class="cp__note size-s">Both points need data on the current layer to compute the gradient.</div>
    {:else}
        <div class="cp__muted size-s cp__pad">Set both A and B to compare their colours and compute the gradient.</div>
    {/if}

    {#if toast}
        <div class="cp__toast size-s">{toast}</div>
    {/if}
</section>

<script lang="ts">
    import bcast from '@windy/broadcast';
    import { map } from '@windy/map';
    import { emitter as pickerEmitter } from '@windy/picker';
    import store from '@windy/store';
    import { onDestroy, onMount, tick } from 'svelte';

    import config from './pluginConfig';
    import {
        bearingDeg,
        compass,
        deltaE2000,
        distanceKm,
        fmtDms,
        fmtLat,
        fmtLon,
        greatCirclePoints,
        lerpRGBA,
        parseLatLon,
        sampleGradient,
        subGradient,
        textOn,
        toCss,
        toHex,
        toHslString,
        toRgb,
    } from './colorMath';
    import { drawBlend, drawLegend, drawScaleRamp, drawTransect } from './draw';
    import { getLayerInfo, samplePoints, toDisplay } from './probe';

    import type { LL, RGBA } from './colorMath';
    import type { Marker, TransectPoint } from './draw';
    import type { LayerInfo, Sample, ScaleMode } from './probe';

    type Slot = 'A' | 'B';
    type Target = 'auto' | Slot;

    const { title } = config;
    const STORAGE_KEY = 'windy-plugin-color-probe';
    const TRANSECT_N = 64;

    const targets: { id: Target; label: string; hint: string }[] = [
        { id: 'auto', label: 'Auto A/B', hint: 'First picker sets A, next B, then alternate' },
        { id: 'A', label: 'A', hint: 'Every picker placement moves point A' },
        { id: 'B', label: 'B', hint: 'Every picker placement moves point B' },
    ];

    /* ---------- state ---------- */
    const saved = (() => {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        } catch {
            return {};
        }
    })();

    let scaleMode: ScaleMode = saved.scaleMode === 'current' ? 'current' : 'default';
    let target: Target = ['auto', 'A', 'B'].includes(saved.target) ? saved.target : 'auto';
    let exportUnits: 'raw' | 'display' = saved.exportUnits === 'display' ? 'display' : 'raw';
    let pA: LL | null = saved.pA ?? null;
    let pB: LL | null = saved.pB ?? null;

    let info: LayerInfo | null = null;
    let sA: Sample | null = null;
    let sB: Sample | null = null;
    let transect: Sample[] = [];
    let busy = false;
    let toast = '';
    let toastTimer: ReturnType<typeof setTimeout> | null = null;
    let nextAuto: Slot = 'A';
    let lastPickerSlot: Slot | null = null;
    let generation = 0;

    let legendCv: HTMLCanvasElement;
    let rampCv: HTMLCanvasElement;
    let blendCv: HTMLCanvasElement;
    let transectCv: HTMLCanvasElement;

    $: localStorage.setItem(STORAGE_KEY, JSON.stringify({ scaleMode, target, exportUnits, pA, pB }));

    /* ---------- derived ---------- */
    $: okA = sA?.status === 'ok';
    $: okB = sB?.status === 'ok';
    $: dispA = sA?.display ?? 0;
    $: dispB = sB?.display ?? 0;
    $: dDisplay = dispB - dispA;
    $: distKm = pA && pB ? distanceKm(pA, pB) : 0;
    $: bearing = pA && pB ? bearingDeg(pA, pB) : 0;
    $: per100 = distKm > 0 ? (dDisplay / distKm) * 100 : 0;
    $: dE = sA?.rgba && sB?.rgba ? deltaE2000(sA.rgba, sB.rgba) : 0;
    $: crossed =
        info && sA?.value != null && sB?.value != null
            ? info.gradient
                  .map(s => s[0])
                  .filter(v => v > Math.min(sA!.value!, sB!.value!) && v < Math.max(sA!.value!, sB!.value!))
            : [];
    $: midScale = (
        info && sA?.value != null && sB?.value != null
            ? sampleGradient(info.gradient, (sA.value + sB.value) / 2).rgba
            : [0, 0, 0, 0]
    ) as RGBA;
    $: midBlend = (sA?.rgba && sB?.rgba ? lerpRGBA(sA.rgba, sB.rgba, 0.5) : [0, 0, 0, 0]) as RGBA;
    $: tVals = transect.filter(t => t.status === 'ok' && t.display !== null).map(t => t.display as number);
    $: tMin = tVals.length ? Math.min(...tVals) : 0;
    $: tMax = tVals.length ? Math.max(...tVals) : 0;
    $: tMissing = transect.length - tVals.length;
    // largest absolute change between neighbouring transect samples, per 100 km
    $: steepest = (() => {
        const step = distKm / Math.max(1, transect.length - 1);
        let best = 0;
        for (let i = 1; i < transect.length; i++) {
            const a = transect[i - 1].display;
            const b = transect[i].display;
            if (a === null || b === null || step <= 0 || transect[i].status !== 'ok' || transect[i - 1].status !== 'ok') {
                continue;
            }
            const g = ((b - a) / step) * 100;
            if (Math.abs(g) > Math.abs(best)) {
                best = g;
            }
        }
        return best;
    })();

    /* ---------- typed coordinates ---------- */
    const fmtTyped = (p: LL | null) => (p ? `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}` : '');
    let typed: Record<Slot, string> = { A: fmtTyped(pA), B: fmtTyped(pB) };
    let typedBad: Record<Slot, boolean> = { A: false, B: false };
    /** keep the fields showing the current points (picker, drag or typed) */
    function syncTyped() {
        typed = { A: fmtTyped(pA), B: fmtTyped(pB) };
    }

    function applyTyped(slot: Slot) {
        const p = parseLatLon(typed[slot]);
        if (!p) {
            typedBad[slot] = true;
            showToast('Could not read those coordinates');
            return;
        }
        typedBad[slot] = false;
        setPoint(slot, p);
        fitPoints();
    }

    /** Make sure the points are on screen — values can only be read from the visible map. */
    function fitPoints() {
        const pts = [pA, pB].filter((p): p is LL => !!p);
        if (!pts.length) {
            return;
        }
        try {
            const b = map.getBounds();
            if (pts.every(p => b.contains([p.lat, p.lon]))) {
                return;
            }
            if (pts.length === 1) {
                map.panTo([pts[0].lat, pts[0].lon]);
            } else {
                map.fitBounds(
                    L.latLngBounds(pts.map(p => [p.lat, p.lon] as [number, number])),
                    { padding: [60, 60] },
                );
            }
        } catch (e) {
            console.warn('color-probe: fit', e);
        }
    }

    function swap() {
        [pA, pB] = [pB, pA];
        syncTyped();
        syncMarkers();
        refreshAll();
    }

    $: stops =
        info && sA?.value != null && sB?.value != null ? subGradient(info.gradient, sA.value, sB.value) : [];
    // keep A → B order in the export, so it reads like the ramp above
    $: orderedStops = sA?.value != null && sB?.value != null && sA.value > sB.value ? [...stops].reverse() : stops;
    $: exportJson = info ? formatStops(orderedStops, exportUnits, info) : '';
    $: cssGradient = buildCss(orderedStops);
    $: fullScaleJson = info ? formatStops(info.gradient, 'raw', info) : '';

    /* ---------- formatting ---------- */
    const round = (v: number, d = 2) => +v.toFixed(d);
    const fmtNum = (v: number) => {
        const a = Math.abs(v);
        return a >= 100 ? v.toFixed(1) : a >= 1 || a === 0 ? v.toFixed(2) : String(+v.toPrecision(3));
    };
    const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmtNum(Math.abs(v))}`;

    function fmtStopValue(v: number) {
        if (!info) {
            return String(round(v));
        }
        const d = toDisplay(info, v);
        return d !== v && info.unit ? `${round(v)} (${round(d, 1)} ${info.unit})` : `${round(v)}${info.unit ? ` ${info.unit}` : ''}`;
    }

    function formatStops(list: [number, RGBA][], units: 'raw' | 'display', li: LayerInfo) {
        const rows = list.map(([v, c]) => `[${round(units === 'display' ? toDisplay(li, v) : v)},[${c.join(',')}]]`);
        return `[${rows.join(',\n')}]`;
    }

    function buildCss(list: [number, RGBA][]) {
        if (list.length < 2) {
            return '';
        }
        const a = list[0][0];
        const b = list[list.length - 1][0];
        const parts = list.map(([v, c]) => `${toRgb(c)} ${b === a ? 0 : round(((v - a) / (b - a)) * 100, 1)}%`);
        return `linear-gradient(to right, ${parts.join(', ')})`;
    }

    function stopText(s: Sample) {
        if (!info || s.value === null) {
            return '';
        }
        const g = info.gradient;
        if (s.lower < 0) {
            return `below the lowest stop (${fmtStopValue(g[0][0])})`;
        }
        if (s.lower >= g.length - 1) {
            return `at/above the highest stop (${fmtStopValue(g[g.length - 1][0])})`;
        }
        const lo = g[s.lower];
        const hi = g[s.lower + 1];
        return `${Math.round(s.t * 100)}% from ${round(lo[0])} ${toHex(lo[1])} to ${round(hi[0])} ${toHex(hi[1])}`;
    }

    const statusText = (st: Sample['status']) =>
        st === 'offmap'
            ? 'Point is outside the visible map — pan or zoom out so it is on screen.'
            : st === 'unsupported'
              ? 'This layer cannot be read as values (e.g. satellite/radar images).'
              : 'No data at this point on the current layer.';

    const dEText = (d: number) =>
        d < 1
            ? 'indistinguishable'
            : d < 3
              ? 'barely different'
              : d < 10
                ? 'noticeably different'
                : d < 25
                  ? 'clearly different'
                  : 'very different colours';

    /* ---------- map markers ---------- */
    const markers: Record<Slot, L.Marker | null> = { A: null, B: null };
    let line: L.Polyline | null = null;

    function syncMarkers() {
        for (const slot of ['A', 'B'] as Slot[]) {
            const p = slot === 'A' ? pA : pB;
            const m = markers[slot];
            if (!p) {
                if (m) {
                    m.remove();
                    markers[slot] = null;
                }
                continue;
            }
            if (m) {
                m.setLatLng([p.lat, p.lon]);
                continue;
            }
            try {
                const icon = L.divIcon({
                    className: 'cp-marker',
                    html: `<div class="cp-marker__pin cp-marker__pin--${slot.toLowerCase()}"><span>${slot}</span></div>`,
                    iconSize: [22, 22],
                    iconAnchor: [11, 26],
                });
                const mk = L.marker([p.lat, p.lon], { icon, draggable: true, zIndexOffset: 900 }).addTo(map);
                mk.on('dragend', () => {
                    const ll = mk.getLatLng();
                    setPoint(slot, { lat: ll.lat, lon: ll.lng });
                });
                markers[slot] = mk;
            } catch (e) {
                console.warn('color-probe: marker', e);
            }
        }
        try {
            if (pA && pB) {
                const pts = greatCirclePoints(pA, pB, 32).map(p => [p.lat, p.lon] as [number, number]);
                if (line) {
                    line.setLatLngs(pts);
                } else {
                    line = L.polyline(pts, { color: '#fff', weight: 2, dashArray: '6 5', opacity: 0.9, interactive: false }).addTo(map);
                }
            } else if (line) {
                line.remove();
                line = null;
            }
        } catch (e) {
            console.warn('color-probe: line', e);
        }
    }

    /* ---------- sampling ---------- */
    async function refreshAll() {
        const gen = ++generation;
        info = getLayerInfo(scaleMode);
        drawAll();
        if (!info) {
            sA = sB = null;
            transect = [];
            return;
        }
        const li = info;
        const pts = [pA, pB].filter((p): p is LL => !!p);
        const res = pts.length ? await samplePoints(pts, li) : [];
        if (gen !== generation) {
            return;
        }
        sA = pA ? res[0] : null;
        sB = pB ? res[pA ? 1 : 0] : null;
        transect = [];
        await tick();
        drawAll();
        if (pA && pB && sA?.status === 'ok' && sB?.status === 'ok') {
            busy = true;
            const tr = await samplePoints(greatCirclePoints(pA, pB, TRANSECT_N - 1), li);
            if (gen !== generation) {
                return;
            }
            transect = tr;
            busy = false;
            await tick();
            drawAll();
        }
    }

    function drawAll() {
        if (legendCv) {
            const m: Marker[] = [];
            if (sA?.value != null && sA.status === 'ok') {
                m.push({ value: sA.value, label: 'A', color: '#ff4d6d' });
            }
            if (sB?.value != null && sB.status === 'ok') {
                m.push({ value: sB.value, label: 'B', color: '#4dabff' });
            }
            drawLegend(legendCv, info?.gradient ?? [], m);
        }
        if (info && sA?.rgba && sB?.rgba && sA.value != null && sB.value != null) {
            if (rampCv) {
                drawScaleRamp(rampCv, info.gradient, sA.value, sB.value);
            }
            if (blendCv) {
                drawBlend(blendCv, sA.rgba, sB.rgba);
            }
            if (transectCv) {
                const pts: TransectPoint[] = transect.map(t => ({ v: t.status === 'ok' ? t.display : null, rgba: t.rgba }));
                drawTransect(transectCv, pts, distKm, info.unit);
            }
        }
    }

    /* ---------- actions ---------- */
    const norm = (p: { lat: number; lon?: number; lng?: number }): LL => ({
        lat: +p.lat,
        lon: +(p.lon ?? p.lng ?? 0),
    });

    function setPoint(slot: Slot, p: LL) {
        if (slot === 'A') {
            pA = p;
        } else {
            pB = p;
        }
        syncTyped();
        syncMarkers();
        refreshAll();
    }

    function clearPoint(slot: Slot) {
        if (slot === 'A') {
            pA = null;
        } else {
            pB = null;
        }
        nextAuto = slot;
        syncTyped();
        syncMarkers();
        refreshAll();
    }

    function setTarget(t: Target) {
        target = t;
        lastPickerSlot = null;
    }

    function centre(p: LL) {
        map.panTo([p.lat, p.lon]);
    }

    function copy(text: string) {
        const done = () => showToast('Copied');
        try {
            navigator.clipboard.writeText(text).then(done, () => showToast('Copy failed'));
        } catch {
            showToast('Copy failed');
        }
    }

    function showToast(t: string) {
        toast = t;
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(() => (toast = ''), 1300);
    }

    /* ---------- Windy events ---------- */
    function onPickerOpened(params: { lat: number; lon: number }) {
        if (!params || !Number.isFinite(+params.lat)) {
            return;
        }
        let slot: Slot;
        if (target !== 'auto') {
            slot = target;
        } else if (!pA) {
            slot = 'A';
        } else if (!pB) {
            slot = 'B';
        } else {
            slot = nextAuto;
        }
        nextAuto = slot === 'A' ? 'B' : 'A';
        lastPickerSlot = slot;
        setPoint(slot, norm(params));
    }

    function onPickerMoved(params: { lat: number; lon: number }) {
        if (!params || !Number.isFinite(+params.lat)) {
            return;
        }
        const slot = target !== 'auto' ? target : lastPickerSlot;
        if (slot) {
            setPoint(slot, norm(params));
        }
    }

    let redrawTimer: ReturnType<typeof setTimeout> | null = null;
    function onRedraw() {
        // timeline, layer, level, model or metric changed and the map has been redrawn
        if (redrawTimer) {
            clearTimeout(redrawTimer);
        }
        redrawTimer = setTimeout(refreshAll, 150);
    }

    function onResize() {
        drawAll();
    }

    export const onopen = (params?: unknown) => {
        const p = params as { lat?: number; lon?: number; lng?: number } | undefined;
        if (p && Number.isFinite(+(p.lat as number)) && (p.lon !== undefined || p.lng !== undefined)) {
            // opened from the map's context menu
            onPickerOpened(norm(p as { lat: number }) as { lat: number; lon: number });
        } else {
            refreshAll();
        }
    };

    let overlayListener: unknown = null;

    onMount(() => {
        pickerEmitter.on('pickerOpened', onPickerOpened);
        pickerEmitter.on('pickerMoved', onPickerMoved);
        bcast.on('redrawFinished', onRedraw);
        overlayListener = store.on('overlay', onRedraw);
        addEventListener('resize', onResize);
        syncMarkers();
        refreshAll();
    });

    onDestroy(() => {
        pickerEmitter.off('pickerOpened', onPickerOpened);
        pickerEmitter.off('pickerMoved', onPickerMoved);
        bcast.off('redrawFinished', onRedraw);
        if (overlayListener !== null) {
            store.off(overlayListener as number);
        }
        removeEventListener('resize', onResize);
        if (redrawTimer) {
            clearTimeout(redrawTimer);
        }
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        generation++;
        markers.A?.remove();
        markers.B?.remove();
        line?.remove();
    });
</script>

<style lang="less">
    .cp {
        padding-bottom: 20px;
        &__muted {
            opacity: 0.65;
        }
        &__pad {
            padding: 6px 2px;
        }
        &__layer {
            padding: 6px 0 8px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        }
        &__layer-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            flex-wrap: wrap;
            margin-bottom: 4px;
            select {
                margin-left: 4px;
                max-width: 250px;
                background: rgba(0, 0, 0, 0.35);
                color: inherit;
                border: 1px solid rgba(255, 255, 255, 0.25);
                border-radius: 4px;
                padding: 2px 4px;
            }
        }
        &__layer-name {
            font-weight: bold;
            font-size: 15px;
        }
        &__legend {
            display: block;
            width: 100%;
            height: 30px;
            margin-top: 4px;
        }
        &__legend-ends {
            display: flex;
            justify-content: space-between;
        }
        &__note {
            background: rgba(255, 200, 0, 0.12);
            border-left: 3px solid rgba(255, 200, 0, 0.7);
            padding: 4px 6px;
            margin: 4px 0;
        }
        &__hint {
            opacity: 0.7;
            margin: 2px 0 8px;
        }
        &__target {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-top: 8px;
        }
        &__seg {
            display: inline-flex;
            border: 1px solid rgba(255, 255, 255, 0.3);
            border-radius: 5px;
            overflow: hidden;
            button {
                background: transparent;
                color: inherit;
                border: 0;
                padding: 3px 10px;
                cursor: pointer;
                border-right: 1px solid rgba(255, 255, 255, 0.2);
                &:last-child {
                    border-right: 0;
                }
            }
        }
        &__seg--on {
            background: rgba(255, 255, 255, 0.22) !important;
            font-weight: bold;
        }
        &__btn {
            background: rgba(255, 255, 255, 0.12);
            color: inherit;
            border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 4px;
            padding: 3px 8px;
            cursor: pointer;
            &:hover {
                background: rgba(255, 255, 255, 0.22);
            }
            &--sm {
                padding: 0 5px;
                font-size: 12px;
                line-height: 18px;
            }
        }
        &__card {
            background: rgba(0, 0, 0, 0.22);
            border-radius: 6px;
            padding: 6px 8px;
            margin-bottom: 8px;
            &--empty {
                opacity: 0.8;
            }
        }
        &__card-head {
            display: flex;
            align-items: center;
            gap: 6px;
        }
        &__coords {
            font-weight: bold;
            flex: 1;
        }
        &__dms {
            margin: 2px 0 6px 28px;
        }
        &__pin {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            font-weight: bold;
            font-size: 12px;
            color: #fff;
            border: 2px solid #fff;
            flex: none;
            &--a {
                background: #e63956;
            }
            &--b {
                background: #2b8ce6;
            }
        }
        &__color {
            display: flex;
            gap: 8px;
            align-items: stretch;
        }
        &__swatch {
            flex: none;
            width: 92px;
            min-height: 92px;
            border-radius: 6px;
            border: 1px solid rgba(255, 255, 255, 0.35);
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
            padding: 5px;
            font-size: 12px;
            b {
                font-size: 13px;
            }
        }
        &__table {
            border-collapse: collapse;
            width: 100%;
            th {
                text-align: left;
                font-weight: normal;
                opacity: 0.65;
                padding: 1px 6px 1px 0;
                white-space: nowrap;
                vertical-align: top;
            }
            td {
                padding: 1px 0;
                word-break: break-word;
            }
        }
        &__copyable {
            cursor: copy;
            &:hover {
                text-decoration: underline dotted;
            }
        }
        &__input {
            display: flex;
            gap: 4px;
            margin: 4px 0 2px 26px;
            input {
                flex: 1;
                min-width: 0;
                background: rgba(0, 0, 0, 0.35);
                color: inherit;
                border: 1px solid rgba(255, 255, 255, 0.25);
                border-radius: 4px;
                padding: 2px 6px;
                font-size: 12px;
            }
            &--bad {
                border-color: #ff5a5a !important;
            }
        }
        &__section--row {
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        &__headline {
            background: rgba(255, 255, 255, 0.08);
            border-radius: 6px;
            padding: 6px 8px;
            margin-bottom: 6px;
        }
        &__headline-label {
            text-transform: uppercase;
            letter-spacing: 0.04em;
            opacity: 0.7;
        }
        &__headline-value {
            font-size: 20px;
            font-weight: bold;
            margin: 1px 0;
        }
        &__grad {
            border-top: 1px solid rgba(255, 255, 255, 0.12);
            padding-top: 6px;
        }
        &__section {
            font-weight: bold;
            margin: 6px 0 4px;
        }
        &__strip-label {
            margin: 8px 0 2px;
            opacity: 0.8;
        }
        &__strip {
            display: block;
            width: 100%;
            height: 22px;
            border-radius: 3px;
        }
        &__transect {
            display: block;
            width: 100%;
            height: 150px;
            background: rgba(0, 0, 0, 0.25);
            border-radius: 4px;
        }
        &__mid {
            display: flex;
            align-items: center;
            gap: 4px;
            flex-wrap: wrap;
            margin-top: 4px;
        }
        &__chip {
            display: inline-block;
            width: 14px;
            height: 14px;
            border-radius: 3px;
            border: 1px solid rgba(255, 255, 255, 0.4);
        }
        &__export-opts {
            display: flex;
            gap: 12px;
            flex-wrap: wrap;
            margin-bottom: 4px;
        }
        &__code {
            background: rgba(0, 0, 0, 0.35);
            border-radius: 4px;
            padding: 6px;
            font-size: 11px;
            max-height: 160px;
            overflow: auto;
            white-space: pre;
            user-select: text;
            margin: 0;
        }
        &__actions {
            display: flex;
            gap: 6px;
            flex-wrap: wrap;
            margin-top: 6px;
        }
        &__toast {
            position: sticky;
            bottom: 6px;
            margin: 8px auto 0;
            width: max-content;
            background: rgba(0, 0, 0, 0.8);
            padding: 4px 12px;
            border-radius: 12px;
        }
    }

    :global(.cp-marker) {
        background: none;
        border: 0;
    }
    :global(.cp-marker__pin) {
        width: 22px;
        height: 22px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 2px solid #fff;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
        color: #fff;
        font: bold 11px/18px sans-serif;
        text-align: center;
        cursor: grab;
    }
    :global(.cp-marker__pin span) {
        display: block;
        transform: rotate(45deg);
    }
    :global(.cp-marker__pin--a) {
        background: #e63956;
    }
    :global(.cp-marker__pin--b) {
        background: #2b8ce6;
    }
</style>
