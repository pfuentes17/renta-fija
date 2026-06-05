// ICA — Exportaciones e Importaciones totales (datos.gob.ar)
exports.handler = async () => {
  try {
    const url = 'https://apis.datos.gob.ar/series/api/series/?ids=74.3_IET_0_M_16,74.3_IIT_0_M_25&limit=12&sort=desc&format=json';
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();

    const rows = [...(json.data || [])].reverse();
    const labels = [], expo = [], impo = [], saldo = [];

    rows.forEach(([fecha, e, i]) => {
      const d = new Date(fecha);
      labels.push(['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'][d.getMonth()] + ' ' + String(d.getFullYear()).slice(2));
      const ev = e ? Math.round(e) : null;
      const iv = i ? Math.round(i) : null;
      expo.push(ev);
      impo.push(iv);
      saldo.push(ev != null && iv != null ? ev - iv : null);
    });

    const last = saldo.at(-1);
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      body: JSON.stringify({
        ok: true,
        ica: { l: labels, expo, impo, saldo },
        kpis: {
          expo:   expo.at(-1),
          impo:   impo.at(-1),
          saldo:  last,
          fecha:  labels.at(-1),
        },
      }),
    };
  } catch (e) {
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
