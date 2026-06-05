const nodemailer = require('nodemailer');
const SITE_URL = 'https://calm-dusk-fa89d8.netlify.app';

const RECIPIENTS = [
  'pedrof@grupoamberes.com.ar',
  'soledad@grupoamberes.com.ar',
  'angelesgf@grupoamberes.com.ar',
  'Jheredia@grupoamberes.com.ar',
  'nicolas_lop@hotmail.com',
];

const CATEGORY_LABELS = {
  inflation: 'Inflación',
  labor:     'Mercado laboral',
  activity:  'Actividad económica',
  monetary:  'Política monetaria',
  trade:     'Comercio exterior',
  fiscal:    'Fiscal',
};

const CATEGORY_COLORS = {
  inflation: '#e53e3e',
  labor:     '#38a169',
  activity:  '#3182ce',
  monetary:  '#805ad5',
  trade:     '#dd6b20',
  fiscal:    '#d69e2e',
};

function getWeekRange(date, offset = 0) {
  // offset=0 → this week, offset=1 → next week
  const d = new Date(date);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon...
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - (day === 0 ? 6 : day - 1) + offset * 7);
  monday.setUTCHours(0, 0, 0, 0);
  const friday = new Date(monday);
  friday.setUTCDate(monday.getUTCDate() + 4);
  friday.setUTCHours(23, 59, 59, 999);
  return { monday, friday };
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  const days = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  const months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

function buildEmailHtml(releases, weekLabel, weekRange) {
  const byDay = {};
  releases.forEach(r => {
    if (!byDay[r.date]) byDay[r.date] = [];
    byDay[r.date].push(r);
  });

  const dayBlocks = Object.keys(byDay).sort().map(date => {
    const items = byDay[date].map(r => `
      <tr>
        <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;vertical-align:top;width:36px;font-size:20px">${r.flag}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #f0f0f0;vertical-align:top">
          <span style="display:inline-block;padding:2px 7px;border-radius:3px;font-size:10px;font-weight:600;color:white;background:${CATEGORY_COLORS[r.category] || '#666'};margin-bottom:4px">${CATEGORY_LABELS[r.category] || r.category}</span><br>
          <strong style="color:#1a1a2e;font-size:13px">${r.indicator}</strong><br>
          <span style="color:#666;font-size:12px">${r.detail}</span>
        </td>
      </tr>`).join('');

    return `
      <div style="margin-bottom:20px">
        <div style="background:#1a1a2e;color:#c9a84c;padding:8px 14px;font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;border-radius:4px 4px 0 0">
          ${formatDate(date)}
        </div>
        <table style="width:100%;border-collapse:collapse;background:white;border-radius:0 0 4px 4px;border:1px solid #e8e8e8;border-top:none">
          ${items}
        </table>
      </div>`;
  }).join('');

  const mondayStr = formatDate(weekRange.monday.toISOString().slice(0,10));
  const fridayStr = formatDate(weekRange.friday.toISOString().slice(0,10));

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:'Helvetica Neue',Arial,sans-serif">
<div style="max-width:600px;margin:30px auto">

  <!-- Header -->
  <div style="background:#1a1a2e;padding:24px 28px;border-radius:6px 6px 0 0;display:flex;align-items:center">
    <div style="border:1.5px solid #c9a84c;width:32px;height:32px;display:flex;align-items:center;justify-content:center;color:#c9a84c;font-size:16px;font-weight:600;margin-right:12px;border-radius:2px">A</div>
    <div>
      <div style="color:#c9a84c;font-size:11px;letter-spacing:2px;text-transform:uppercase">Amberes · Dashboard Macro</div>
      <div style="color:#f2efe8;font-size:18px;font-weight:500;margin-top:2px">Calendario de datos — ${weekLabel}</div>
    </div>
  </div>

  <!-- Subheader -->
  <div style="background:#c9a84c;padding:10px 28px">
    <span style="color:#1a1a2e;font-size:12px;font-weight:600;letter-spacing:.5px">${mondayStr} — ${fridayStr} · ${releases.length} publicacion${releases.length !== 1 ? 'es' : ''}</span>
  </div>

  <!-- Body -->
  <div style="background:#f5f5f5;padding:20px 0">
    ${releases.length === 0
      ? '<div style="background:white;border-radius:6px;padding:30px;text-align:center;color:#666;margin:0 0 20px">No hay publicaciones macro relevantes esta semana.</div>'
      : dayBlocks
    }
  </div>

  <!-- Categories legend -->
  <div style="background:white;border-radius:6px;padding:14px 18px;margin-bottom:16px;border:1px solid #e8e8e8">
    <div style="font-size:10px;color:#999;letter-spacing:1.5px;text-transform:uppercase;margin-bottom:8px">Referencias</div>
    <div style="display:flex;flex-wrap:wrap;gap:6px">
      ${Object.entries(CATEGORY_LABELS).map(([k,v]) =>
        `<span style="padding:2px 8px;border-radius:3px;font-size:11px;color:white;background:${CATEGORY_COLORS[k]}">${v}</span>`
      ).join('')}
    </div>
  </div>

  <!-- Footer -->
  <div style="text-align:center;padding:16px;color:#999;font-size:11px">
    Dashboard: <a href="https://calm-dusk-fa89d8.netlify.app" style="color:#c9a84c;text-decoration:none">calm-dusk-fa89d8.netlify.app</a>
    &nbsp;·&nbsp; Amberes Grupo Financiero &nbsp;·&nbsp; ${new Date().getFullYear()}
  </div>

</div>
</body></html>`;
}

async function sendAlert(isFriday) {
  const calRes = await fetch(`${SITE_URL}/data/release-calendar.json`);
  const cal = await calRes.json();
  const now = new Date();

  // Friday → preview next week | Monday → this week
  const offset  = isFriday ? 1 : 0;
  const weekLabel = isFriday ? 'Próxima semana' : 'Esta semana';
  const { monday, friday } = getWeekRange(now, offset);

  const releases = cal.releases.filter(r => {
    const d = new Date(r.date + 'T12:00:00Z');
    return d >= monday && d <= friday;
  });

  const html = buildEmailHtml(releases, weekLabel, { monday, friday });

  const mondayStr = monday.toISOString().slice(0,10);
  const fridayStr = friday.toISOString().slice(0,10);
  const subject = isFriday
    ? `📅 Próxima semana: ${releases.length} publicaciones macro (${mondayStr.slice(5).replace('-','/')} – ${fridayStr.slice(5).replace('-','/')})`
    : `📊 Esta semana: ${releases.length} publicaciones macro (${mondayStr.slice(5).replace('-','/')} – ${fridayStr.slice(5).replace('-','/')})`;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });

  await transporter.sendMail({
    from: `"Amberes Dashboard" <${process.env.GMAIL_USER}>`,
    to: RECIPIENTS.join(', '),
    subject,
    html,
  });

  return { message: 'Email enviado correctamente' };
}

// Monday handler
exports.handlerMonday = async () => {
  try {
    const result = await sendAlert(false);
    return { statusCode: 200, body: JSON.stringify({ ok: true, ...result }) };
  } catch(e) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};

// Friday handler
exports.handlerFriday = async () => {
  try {
    const result = await sendAlert(true);
    return { statusCode: 200, body: JSON.stringify({ ok: true, ...result }) };
  } catch(e) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};

// Manual trigger (GET /?day=monday or /?day=friday)
exports.handler = async (event) => {
  const day = event.queryStringParameters?.day || 'monday';
  try {
    const result = await sendAlert(day === 'friday');
    return { statusCode: 200, body: JSON.stringify({ ok: true, ...result }) };
  } catch(e) {
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: e.message }) };
  }
};
