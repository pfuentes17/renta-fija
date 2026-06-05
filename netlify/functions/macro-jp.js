// Japan macro data via FRED API
const KEY = process.env.FRED_API_KEY;
const BASE = 'https://api.stlouisfed.org/fred/series/observations';

async function fred(id, limit = 12) {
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
    const [cpiObs, ppiObs, urObs, gdpObs, bojObs, tradeObs] = await Promise.all([
      fred('JPNCPIALLMINMEI', 10),    // Japan CPI YoY (% change vs year ago)
      fred('JPNPPIALLMINMEI', 10),   // Japan PPI YoY
      fred('JPNURAGSTT', 8),         // Japan unemployment rate
      fred('JPNRGDPEXP', 8),         // Japan real GDP QoQ
      fred('IRSTCI01JPM156N', 24),   // Japan short-term policy rate
      fred('JPNXTIMVA01NPMEI', 10),  // Japan trade balance YoY %
    ]);

    const bojDeduped = bojObs.filter((o,i) => i===0 || o.value !== bojObs[i-1].value);

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        cpi:   fmt(last(cpiObs))  || null,
        ppi:   fmt(last(ppiObs))  || null,
        ur:    fmt(last(urObs,6)) || null,
        gdp:   gdpObs.length ? { l: gdpObs.map(o=>fmtQ(o.date)), v: gdpObs.map(o=>parseFloat(o.value)) } : null,
        boj:   bojDeduped.length ? { l: bojDeduped.map(o=>fmtM(o.date)), v: bojDeduped.map(o=>parseFloat(o.value)) } : null,
        trade: fmt(last(tradeObs)) || null,
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
