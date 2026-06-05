// Brazil macro — FRED for SELIC + GDP (current), rest from seed/manual.json
const KEY = process.env.FRED_API_KEY;
const BASE = 'https://api.stlouisfed.org/fred/series/observations';

async function fred(id, limit = 20) {
  try {
    const url = `${BASE}?series_id=${id}&api_key=${KEY}&file_type=json&sort_order=desc&limit=${limit}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(9000) });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.observations || []).reverse().filter(o => o.value !== '.');
  } catch(e) { return []; }
}

// Try BCB API with longer timeout and user-agent
async function bcb(series, limit = 20) {
  try {
    const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${series}/dados/ultimos/${limit}?formato=json`;
    const r = await fetch(url, {
      signal: AbortSignal.timeout(12000),
      headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0' }
    });
    if (!r.ok) return null;
    return r.json();
  } catch(e) { return null; }
}

const MES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function fmtFRED(d) { const dt = new Date(d+'T12:00:00Z'); return MES[dt.getUTCMonth()]+' '+String(dt.getUTCFullYear()).slice(2); }
function fmtBCB(s)  { const p=s.split('/'); return MES[parseInt(p[1])-1]+' '+p[2].slice(2); }
function fmtQ(d)    { const dt = new Date(d+'T12:00:00Z'); return `Q${Math.floor(dt.getUTCMonth()/3)+1} ${String(dt.getUTCFullYear()).slice(2)}`; }

exports.handler = async () => {
  try {
    // Fetch in parallel — FRED + BCB attempt
    const [selicObs, gdpObs, ipcaYoY, ipcaMoM, desempleo] = await Promise.all([
      fred('IRSTCI01BRM156N', 24),   // SELIC — FRED, current ✅
      fred('NAEXKP01BRQ657S', 10),   // GDP QoQ — FRED, recent ✅
      bcb(13522, 20),                // IPCA YoY — BCB (may fail from Netlify)
      bcb(433, 20),                  // IPCA MoM — BCB
      bcb(24369, 12),                // Desempleo PNADC — BCB
    ]);

    // SELIC — dedupe consecutive identical values
    const selicDeduped = selicObs.filter((o,i) => i===0 || o.value !== selicObs[i-1].value);

    // Build response — only include fields with data
    const result = { ok: true };

    if (selicDeduped.length) {
      result.selic = {
        l: selicDeduped.map(o => fmtFRED(o.date)),
        v: selicDeduped.map(o => parseFloat(o.value)),
      };
    }

    if (gdpObs.length) {
      result.gdp = {
        l: gdpObs.map(o => fmtQ(o.date)),
        v: gdpObs.map(o => parseFloat(o.value)),
      };
    }

    if (ipcaYoY) {
      result.cpi = {
        l: ipcaYoY.map(o => fmtBCB(o.data)),
        v: ipcaYoY.map(o => parseFloat(o.valor)),
      };
    }

    if (ipcaMoM) {
      result.cpiMoM = ipcaMoM.map(o => parseFloat(o.valor));
    }

    if (desempleo) {
      result.ur = {
        l: desempleo.map(o => fmtBCB(o.data)),
        v: desempleo.map(o => parseFloat(o.valor)),
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify(result),
    };
  } catch(e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
