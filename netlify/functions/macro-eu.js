// Eurozone macro data via FRED API
const KEY = process.env.FRED_API_KEY;
const BASE = 'https://api.stlouisfed.org/fred/series/observations';

async function fred(id, limit = 14) {
  try {
    const url = `${BASE}?series_id=${id}&api_key=${KEY}&file_type=json&sort_order=desc&limit=${limit}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.observations || []).reverse().filter(o => o.value !== '.');
  } catch(e) { return []; }
}

const MES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function fmtM(d) { const dt = new Date(d+'T12:00:00Z'); return MES[dt.getUTCMonth()]+' '+String(dt.getUTCFullYear()).slice(2); }
function fmtQ(d) { const dt = new Date(d+'T12:00:00Z'); return `Q${Math.floor(dt.getUTCMonth()/3)+1} ${String(dt.getUTCFullYear()).slice(2)}`; }
function last(arr, n=8) { return arr.slice(-n); }
function fmt(arr) { return arr.length ? { l: arr.map(o=>fmtM(o.date)), v: arr.map(o=>parseFloat(o.value)) } : null; }

exports.handler = async () => {
  try {
    // Fetch all series — individual failures return []
    const [cpiObs, cpiCoreObs, ppiObs, bceObs, urObs, gdpObs] = await Promise.all([
      fred('HICP2015EZ17INMEI', 14),   // Eurozone HICP index (need to compute YoY)
      fred('HICPCOREZA2015INMEI', 14), // Core HICP index
      fred('PIEAMP01EZM661N', 12),     // PPI YoY Eurozone
      fred('ECBDFR', 24),              // ECB deposit facility rate
      fred('LRHUTTTTEZM156S', 10),     // Eurozone unemployment rate
      fred('EURGDPNQDSMEI', 10),       // Eurozone GDP QoQ
    ]);

    // YoY from index
    function yoyFromIdx(obs) {
      const r = [];
      for (let i = 12; i < obs.length; i++) {
        const c = parseFloat(obs[i].value), p = parseFloat(obs[i-12].value);
        if (!isNaN(c) && !isNaN(p) && p > 0)
          r.push({ date: obs[i].date, value: ((c/p-1)*100).toFixed(1) });
      }
      return r;
    }

    const cpiYoY  = last(yoyFromIdx(cpiObs));
    const coreYoY = last(yoyFromIdx(cpiCoreObs));
    const bceDeduped = bceObs.filter((o,i) => i===0 || o.value !== bceObs[i-1].value);

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        cpi:     fmt(cpiYoY)     || null,
        cpiCore: coreYoY.map(o => parseFloat(o.value)),
        ppi:     fmt(last(ppiObs)) || null,
        bce:     bceDeduped.length ? { l: bceDeduped.map(o=>fmtM(o.date)), v: bceDeduped.map(o=>parseFloat(o.value)) } : null,
        ur:      fmt(last(urObs, 6)) || null,
        gdp:     gdpObs.length ? { l: gdpObs.map(o=>fmtQ(o.date)), v: gdpObs.map(o=>parseFloat(o.value)) } : null,
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
