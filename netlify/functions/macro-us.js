// US macro data via FRED API (St. Louis Fed)
const KEY = process.env.FRED_API_KEY;
const BASE = 'https://api.stlouisfed.org/fred/series/observations';

async function fred(id, limit = 14) {
  const url = `${BASE}?series_id=${id}&api_key=${KEY}&file_type=json&sort_order=desc&limit=${limit}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`FRED ${id}: HTTP ${r.status}`);
  const j = await r.json();
  return (j.observations || []).reverse().filter(o => o.value !== '.');
}

function yoyFromLevel(obs) {
  // obs: [{date, value}] monthly. Returns YoY % change matching latest 12 months
  const result = [];
  for (let i = 12; i < obs.length; i++) {
    const curr = parseFloat(obs[i].value);
    const prev = parseFloat(obs[i - 12].value);
    if (!isNaN(curr) && !isNaN(prev) && prev !== 0) {
      result.push({ date: obs[i].date, value: ((curr / prev - 1) * 100).toFixed(1) });
    }
  }
  return result;
}

function momFromLevel(obs) {
  const result = [];
  for (let i = 1; i < obs.length; i++) {
    const curr = parseFloat(obs[i].value);
    const prev = parseFloat(obs[i - 1].value);
    if (!isNaN(curr) && !isNaN(prev) && prev !== 0) {
      result.push({ date: obs[i].date, value: ((curr / prev - 1) * 100).toFixed(2) });
    }
  }
  return result;
}

const MES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function fmtM(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  return MES[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(2);
}
function fmtQ(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `Q${q} ${String(d.getUTCFullYear()).slice(2)}`;
}
function last(arr, n = 12) { return arr.slice(-n); }

exports.handler = async () => {
  try {
    const [
      cpiLvl, cpiCoreLvl, pceLvl, pceCoreLvl, ppiLvl, ppiCoreLvl,
      gdpObs, urObs, nfpObs, fedObs, claimsObs, tradeObs
    ] = await Promise.all([
      fred('CPIAUCSL', 26),      // CPI all items (need 26 for 12mo YoY)
      fred('CPILFESL', 26),      // Core CPI
      fred('PCEPI', 26),         // PCE
      fred('PCEPILFE', 26),      // Core PCE
      fred('PPIACO', 26),        // PPI
      fred('PPICOR', 26),        // Core PPI (finished goods ex food/energy)
      fred('A191RL1Q225SBEA', 10), // Real GDP QoQ annualized
      fred('UNRATE', 12),        // Unemployment rate
      fred('PAYEMS', 13),        // Nonfarm payrolls (level, need MoM change)
      fred('FEDFUNDS', 20),      // Fed funds rate
      fred('IC4WSA', 16),        // Initial claims (weekly, monthly avg approx)
      fred('BOPGSTB', 14),       // Trade balance goods & services
    ]);

    // YoY series
    const cpiYoY   = last(yoyFromLevel(cpiLvl));
    const cpiCoreY = last(yoyFromLevel(cpiCoreLvl));
    const pceYoY   = last(yoyFromLevel(pceLvl));
    const pceCoreY = last(yoyFromLevel(pceCoreLvl));
    const ppiYoY   = last(yoyFromLevel(ppiLvl));
    const ppiCoreY = last(yoyFromLevel(ppiCoreLvl));

    // MoM series
    const cpiMoM = last(momFromLevel(cpiLvl));
    const pceMoM = last(momFromLevel(pceLvl));
    const ppiMoM = last(momFromLevel(ppiLvl));

    // NFP MoM change (thousands)
    const nfpChg = [];
    for (let i = 1; i < nfpObs.length; i++) {
      const chg = Math.round((parseFloat(nfpObs[i].value) - parseFloat(nfpObs[i-1].value)));
      nfpChg.push({ date: nfpObs[i].date, value: chg });
    }

    // Fed funds — dedupe consecutive same values, keep key changes
    const fedDeduped = fedObs.filter((o, i) => i === 0 || o.value !== fedObs[i-1].value);

    // Format output
    const fmt = (arr) => ({ l: arr.map(o => fmtM(o.date)), v: arr.map(o => parseFloat(o.value)) });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        gdp:     { l: gdpObs.map(o => fmtQ(o.date)),  v: gdpObs.map(o => parseFloat(o.value)) },
        cpi:     fmt(cpiYoY),
        cpiCore: cpiCoreY.map(o => parseFloat(o.value)),
        cpiMoM:  cpiMoM.map(o => parseFloat(o.value)),
        pce:     fmt(pceYoY),
        pceCore: pceCoreY.map(o => parseFloat(o.value)),
        pceMoM:  pceMoM.map(o => parseFloat(o.value)),
        ppi:     fmt(ppiYoY),
        ppiCore: ppiCoreY.map(o => parseFloat(o.value)),
        ppiMoM:  ppiMoM.map(o => parseFloat(o.value)),
        ur:      fmt(last(urObs)),
        nfp:     { l: last(nfpChg).map(o => fmtM(o.date)), v: last(nfpChg).map(o => o.value) },
        fed:     { l: fedDeduped.map(o => fmtM(o.date)), v: fedDeduped.map(o => parseFloat(o.value)) },
        claims:  fmt(last(claimsObs, 16)),
        trade:   { l: last(tradeObs, 12).map(o => fmtM(o.date)), v: last(tradeObs, 12).map(o => Math.round(parseFloat(o.value)/1000)) },
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
