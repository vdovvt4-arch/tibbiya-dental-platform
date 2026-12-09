"use client";

export interface ReportSummaryCard {
  label: string;
  value: string | number;
}

export interface OfficialReportOptions {
  title: string;
  subtitle?: string;
  meta?: { label: string; value: string }[];
  summaryCards?: ReportSummaryCard[];
  columns: string[];
  rows: (string | number)[][];
  signatureLeft?: string;
  signatureRight?: string;
}

function escapeHtml(val: string | number): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * فتح تقرير رسمي بترويسة كلية طب الأسنان — جامعة أهل البيت جاهز للطباعة أو الحفظ كـ PDF
 */
export function printOfficialReport(opts: OfficialReportOptions) {
  const win = window.open("", "_blank", "noopener,noreferrer,width=980,height=780");
  if (!win) {
    alert("يرجى السماح للنوافذ المنبثقة (Pop-ups) لفتح التقرير الرسمي والطباعة كـ PDF.");
    return;
  }

  const issuedAt = new Date().toLocaleDateString("ar-IQ", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const metaHtml = (opts.meta ?? [])
    .map(
      (m) =>
        `<div class="meta-item"><span class="meta-label">${escapeHtml(m.label)}:</span> <strong>${escapeHtml(m.value)}</strong></div>`,
    )
    .join("");

  const cardsHtml = (opts.summaryCards ?? [])
    .map(
      (c) =>
        `<div class="stat"><div class="stat-val">${escapeHtml(c.value)}</div><div class="stat-lbl">${escapeHtml(c.label)}</div></div>`,
    )
    .join("");

  const headHtml = opts.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
  const bodyHtml = opts.rows
    .map(
      (row, idx) =>
        `<tr><td class="num">${idx + 1}</td>${row
          .map((cell) => {
            const txt = String(cell ?? "");
            const isWarn = /(إنذار نهائي|غائب|محروم)/.test(txt);
            const isFirst = /إنذار أولي|مجاز/.test(txt);
            const cls = isWarn ? "badge-red" : isFirst ? "badge-amber" : "";
            return `<td class="${cls}">${escapeHtml(txt)}</td>`;
          })
          .join("")}</tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(opts.title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 18px;
      direction: rtl;
      font-size: 12px;
      line-height: 1.55;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .header-right h1 {
      margin: 0;
      font-size: 16px;
      font-weight: 800;
      color: #0c4a6e;
    }
    .header-right p {
      margin: 2px 0 0;
      font-size: 11px;
      color: #475569;
      font-weight: 600;
    }
    .header-left {
      text-align: left;
      font-size: 11px;
      color: #475569;
    }
    .brand-pill {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      padding: 3px 10px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 11px;
      margin-bottom: 4px;
    }
    .title-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 14px;
    }
    .title-box h2 {
      margin: 0;
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
    }
    .title-box .sub {
      margin: 3px 0 0;
      font-size: 11.5px;
      color: #475569;
    }
    .meta-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin-top: 8px;
      font-size: 11px;
    }
    .meta-label { color: #64748b; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .stat {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
      text-align: center;
      background: #ffffff;
    }
    .stat-val { font-size: 16px; font-weight: 800; color: #0284c7; }
    .stat-lbl { font-size: 10.5px; color: #64748b; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
      font-size: 11px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: right;
    }
    th {
      background: #0c4a6e;
      color: #ffffff;
      font-weight: 700;
      white-space: nowrap;
    }
    tr:nth-child(even) td { background: #f8fafc; }
    td.num { text-align: center; font-weight: 700; color: #475569; width: 32px; }
    td.badge-red { color: #b91c1c; font-weight: 700; background: #fef2f2 !important; }
    td.badge-amber { color: #b45309; font-weight: 700; background: #fffbeb !important; }
    .signatures {
      display: flex;
      justify-content: space-between;
      margin-top: 28px;
      padding-top: 14px;
      border-top: 1px dashed #cbd5e1;
      font-size: 11.5px;
      font-weight: 700;
      color: #334155;
    }
    .sig-box { text-align: center; min-width: 180px; }
    .sig-line { margin-top: 28px; border-top: 1px solid #94a3b8; padding-top: 4px; font-weight: 500; font-size: 10.5px; color: #64748b; }
    .print-bar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 12px;
    }
    .print-btn {
      background: #0284c7;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      font-weight: 700;
      cursor: pointer;
      font-family: inherit;
    }
    @media print {
      body { padding: 0; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">طباعة / حفظ كملف PDF</button>
  </div>

  <header class="header">
    <div class="header-right">
      <h1>جامعة أهل البيت (عليهم السلام) — كلية طب الأسنان</h1>
      <p>جمهورية العراق · وزارة التعليم العالي والبحث العلمي</p>
    </div>
    <div class="header-left">
      <div class="brand-pill">منصة طبية · FRD</div>
      <div>تاريخ الإصدار: ${escapeHtml(issuedAt)}</div>
    </div>
  </header>

  <section class="title-box">
    <h2>${escapeHtml(opts.title)}</h2>
    ${opts.subtitle ? `<p class="sub">${escapeHtml(opts.subtitle)}</p>` : ""}
    ${metaHtml ? `<div class="meta-grid">${metaHtml}</div>` : ""}
  </section>

  ${cardsHtml ? `<section class="stats">${cardsHtml}</section>` : ""}

  <table>
    <thead>
      <tr>
        <th>ت</th>
        ${headHtml}
      </tr>
    </thead>
    <tbody>
      ${bodyHtml}
    </tbody>
  </table>

  <footer class="signatures">
    <div class="sig-box">
      <div>${escapeHtml(opts.signatureRight ?? "توقيع أستاذ المادة / المقرر")}</div>
      <div class="sig-line">الاسم والتوقيع</div>
    </div>
    <div class="sig-box">
      <div>${escapeHtml(opts.signatureLeft ?? "مصادقة عمادة كلية طب الأسنان")}</div>
      <div class="sig-line">الختم والتاريخ</div>
    </div>
  </footer>

  <script>
    setTimeout(function() { window.print(); }, 350);
  </script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
