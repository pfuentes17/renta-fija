// Resultado fiscal primario mensual (datos.gob.ar — IMIG Mecon)
exports.handler = async () => {
  try {
    const url = 'https://apis.datos.gob.ar/series/api/series/?ids=452.3_RESULTADO_RIO_0_M_18_54&limit=12&sort=desc&format=json';
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();

    const rows = [...(json.data || [])].reverse();
    const labels = [], primario = [];

    rows.forEach(([fecha, v]) => {
      const d = new Date(fecha);
      labels.push(['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2));
      primario.push(v ? Math.round(v) : null);
    });

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        fiscal: { l: labels, primario },
        kpis: {
          ultimo: primario.at(-1),
          fecha:  labels.at(-1),
          superavit: (primario.at(-1) ?? 0) > 0,
        },
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
