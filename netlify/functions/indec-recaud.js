// Recaudación AFIP total mensual (datos.gob.ar)
exports.handler = async () => {
  try {
    const url = 'https://apis.datos.gob.ar/series/api/series/?ids=172.3_TL_RECAION_M_0_0_17&limit=14&sort=desc&format=json';
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();

    const rows = [...(json.data || [])].reverse();
    const labels = [], total = [];

    rows.forEach(([fecha, v]) => {
      const d = new Date(fecha);
      labels.push(['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2));
      total.push(v ? Math.round(v) : null);
    });

    // Variación YoY del último mes
    const n = total.length;
    const yoy = n >= 13 && total[n-1] && total[n-13]
      ? Math.round((total[n-1] / total[n-13] - 1) * 1000) / 10
      : null;
    const mom = n >= 2 && total[n-1] && total[n-2]
      ? Math.round((total[n-1] / total[n-2] - 1) * 1000) / 10
      : null;

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        recaud: { l: labels, total },
        kpis: {
          ultimo:  total.at(-1),
          yoy,
          mom,
          fecha:   labels.at(-1),
        },
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
