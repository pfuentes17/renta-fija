// IPC MoM (datos.gob.ar) + IPC YoY (argentinadatos.com)
// IPC Núcleo, Regulados, Estacionales (datos.gob.ar)
exports.handler = async () => {
  try {
    const BASE = 'https://apis.datos.gob.ar/series/api/series';
    const IDs = [
      '148.3_INIVELNAL_DICI_M_26:percent_change',       // General MoM
      '148.3_INUCLEONAL_DICI_M_26:percent_change',      // Núcleo MoM
      '148.3_IREGULANAL_DICI_M_26:percent_change',      // Regulados MoM
      '148.3_IESTACIONL_DICI_M_26:percent_change',      // Estacionales MoM
    ];

    const [seriesRes, yoyRes] = await Promise.all([
      fetch(`${BASE}/?ids=${IDs.join(',')}&limit=14&sort=desc&format=json`, { signal: AbortSignal.timeout(8000) }),
      fetch('https://api.argentinadatos.com/v1/finanzas/indices/inflacionInteranual', { signal: AbortSignal.timeout(8000) }),
    ]);

    const seriesJson = seriesRes.ok ? await seriesRes.json() : null;
    const yoyJson    = yoyRes.ok   ? await yoyRes.json()    : [];

    // Parsear series MoM
    const rows = seriesJson?.data || [];
    const fmt  = (v) => v != null ? Math.round(v * 1000) / 10 : null; // decimal → %

    const labels   = [], general = [], nucleo = [], regulados = [], estacion = [];
    [...rows].reverse().forEach(([fecha, g, n, r, e]) => {
      const d = new Date(fecha);
      labels.push(['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2));
      general.push(fmt(g));
      nucleo.push(fmt(n));
      regulados.push(fmt(r));
      estacion.push(fmt(e));
    });

    // IPC YoY — últimos 12 meses
    const yoyArr   = Array.isArray(yoyJson) ? yoyJson.slice(-12) : [];
    const yoyL     = yoyArr.map(({ fecha }) => {
      const d = new Date(fecha);
      return ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2);
    });
    const yoyV     = yoyArr.map(({ valor }) => valor);

    const last     = general.at(-1);
    const lastNuc  = nucleo.at(-1);
    const lastReg  = regulados.at(-1);
    const lastYoY  = yoyV.at(-1);
    const lastLabel= labels.at(-1);

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        ipc:       { l: labels,  v: general },
        nucleo,
        regulados,
        estacion,
        ipcYoY:    { l: yoyL,   v: yoyV },
        kpis: {
          mom:      last,
          yoy:      lastYoY,
          nucleo:   lastNuc,
          regulados:lastReg,
          fecha:    lastLabel,
        },
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
