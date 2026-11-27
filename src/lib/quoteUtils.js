import { jsPDF } from 'jspdf';

export function generateQuoteRef() {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KG-${year}-${rand}`;
}

export function formatPlainAed(amount) {
  return `AED ${Number(amount || 0).toLocaleString('en-AE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateQuoteTotals({
  items = [],
  addons = [],
  serviceFee = 300,
  includeVat = true,
  vatRate = 5,
}) {
  const plantsSubtotal = items.reduce((sum, item) => sum + item.unit_price * item.qty, 0);
  const addonsSubtotal = addons.reduce((sum, a) => sum + a.price_aed * a.qty, 0);
  const subtotal = plantsSubtotal + addonsSubtotal + Number(serviceFee || 0);
  const vatAmount = includeVat ? Number(((subtotal * Number(vatRate || 5)) / 100).toFixed(2)) : 0;
  const total = Number((subtotal + vatAmount).toFixed(2));

  return {
    plantsSubtotal,
    addonsSubtotal,
    serviceFee: Number(serviceFee || 0),
    subtotal,
    vatAmount,
    total,
  };
}

export function buildPlainTextQuote(quote) {
  const showPrices = quote.show_prices !== false;
  const lines = [
    showPrices
      ? `KAHF GREENS — OFFICIAL LANDSCAPING QUOTATION`
      : `KAHF GREENS — PLANT & LANDSCAPING INQUIRY`,
    `Al Kahf Al Akhdar Landscaping and Gardening Works LLC (Dubai, UAE)`,
    `Reference: ${quote.reference_id}`,
    `Date: ${new Date(quote.created_at || Date.now()).toLocaleDateString('en-GB')}`,
    `Space: ${quote.space_type === 'balcony' ? 'Balcony & Terrace Oasis' : 'Villa Garden & Backyard Sanctuary'}`,
    ``,
    `PLANTS:`,
    ...quote.items.map((i) =>
      showPrices
        ? `- ${i.qty}x ${i.name} (${i.size_label}) — ${formatPlainAed(i.unit_price * i.qty)}`
        : `- ${i.qty}x ${i.name} (${i.size_label})`
    ),
  ];

  if (quote.addons?.length) {
    lines.push(``, `ADD-ONS:`);
    quote.addons.forEach((a) => {
      lines.push(
        showPrices
          ? `- ${a.qty}x ${a.name} — ${formatPlainAed(a.price_aed * a.qty)}`
          : `- ${a.qty}x ${a.name}`
      );
    });
  }

  if (showPrices) {
    lines.push(
      ``,
      `Landscaping & Delivery Service: ${formatPlainAed(quote.service_fee_aed)}`,
      `UAE VAT (5%): ${formatPlainAed(quote.vat_amount_aed)}`,
      `TOTAL: ${formatPlainAed(quote.total_aed)}`
    );
  } else {
    lines.push(``, `Please reply with your pricing & availability for the above items.`);
  }

  if (quote.customer_name || quote.customer_phone) {
    lines.push(
      ``,
      `Customer: ${quote.customer_name || 'Valued Client'} (${quote.customer_phone || 'No phone'})`
    );
  }

  return lines.join('\n');
}

async function loadLogoDataUrl() {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawTableHeader(doc, y, showPrices = true) {
  doc.setFillColor(27, 67, 50);
  doc.rect(16, y, 178, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text('#', 19, y + 5.5);
  doc.text('ITEM & SPECIFICATION', 27, y + 5.5);
  if (showPrices) {
    doc.text('QTY', 132, y + 5.5, { align: 'right' });
    doc.text('UNIT', 160, y + 5.5, { align: 'right' });
    doc.text('TOTAL', 191, y + 5.5, { align: 'right' });
  } else {
    doc.text('QTY', 191, y + 5.5, { align: 'right' });
  }
  return y + 8;
}

export async function downloadQuotePdf(quote) {
  const showPrices = quote.show_prices !== false;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logoData = await loadLogoDataUrl();
  const issueDate = new Date(quote.created_at || Date.now());
  const validUntil = new Date(issueDate.getTime() + 14 * 86400000);

  // Top accent bar
  doc.setFillColor(27, 67, 50);
  doc.rect(0, 0, 210, 4, 'F');

  // Logo & Company Info (Left)
  if (logoData) {
    // logo.png is 504x512 (ratio ~0.9844) — keep exact aspect ratio
    doc.addImage(logoData, 'PNG', 16, 11, 17.7, 18);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(27, 67, 50);
    doc.text('KAHF GREENS', 16, 18);
  }

  const infoX = logoData ? 37 : 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(28, 40, 34);
  doc.text('Al Kahf Al Akhdar Landscaping and Gardening Works LLC', infoX, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 100, 95);
  doc.text('Ras Al Khor Industrial 2, Dubai, UAE', infoX, 20.5);
  doc.text('Tel: +971 4 224 0733  •  WhatsApp: +971 56 509 6880', infoX, 24.8);
  doc.text('info@kahfgreens.ae  •  kahfgreens.ae', infoX, 29.1);

  // Quotation Title & Meta (Right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(27, 67, 50);
  doc.text(showPrices ? 'QUOTATION' : 'QUOTE INQUIRY', 194, 18, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(28, 40, 34);
  doc.text(`Ref: ${quote.reference_id}`, 194, 24.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(90, 100, 95);
  doc.text(`Issue Date: ${issueDate.toLocaleDateString('en-GB')}`, 194, 29, { align: 'right' });
  doc.text(`Valid Until: ${validUntil.toLocaleDateString('en-GB')}`, 194, 33.5, { align: 'right' });

  // Client & Space Summary Card
  let y = 44;
  doc.setFillColor(250, 248, 242);
  doc.setDrawColor(226, 217, 200);
  doc.roundedRect(16, y, 178, 20, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(82, 121, 111);
  doc.text('PREPARED FOR', 20, y + 6);
  doc.text('PROJECT SPACE', 112, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(28, 40, 34);
  doc.text(quote.customer_name || 'Valued Client', 20, y + 11.5);
  doc.text(
    quote.space_type === 'balcony'
      ? 'Balcony & Terrace Oasis'
      : 'Villa Garden & Backyard Sanctuary',
    112,
    y + 11.5
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(90, 100, 95);
  const contactLine = [quote.customer_phone, quote.customer_email].filter(Boolean).join('  •  ') || 'Dubai, UAE';
  doc.text(contactLine, 20, y + 16.5);
  doc.text('Dubai Climate-Tested Botanicals & Installation', 112, y + 16.5);

  // Line Items Table
  y += 26;
  y = drawTableHeader(doc, y, showPrices);

  const rows = [
    ...quote.items.map((i) => ({
      desc: `${i.name} (${i.size_label})`,
      qty: String(i.qty),
      unit: formatPlainAed(i.unit_price),
      total: formatPlainAed(i.unit_price * i.qty),
    })),
    ...(quote.addons || []).map((a) => ({
      desc: `${a.name} (Add-on)`,
      qty: String(a.qty),
      unit: formatPlainAed(a.price_aed),
      total: formatPlainAed(a.price_aed * a.qty),
    })),
    ...(showPrices
      ? [
          {
            desc: 'Landscaping, Delivery & Installation Service',
            qty: '1',
            unit: formatPlainAed(quote.service_fee_aed),
            total: formatPlainAed(quote.service_fee_aed),
          },
        ]
      : []),
  ];

  rows.forEach((row, idx) => {
    if (y > 250) {
      doc.addPage();
      y = drawTableHeader(doc, 18, showPrices);
    }
    if (idx % 2 === 1) {
      doc.setFillColor(250, 248, 242);
      doc.rect(16, y, 178, 8, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(28, 40, 34);
    doc.text(String(idx + 1), 19, y + 5.5);
    doc.text(row.desc.slice(0, showPrices ? 62 : 85), 27, y + 5.5);
    if (showPrices) {
      doc.text(row.qty, 132, y + 5.5, { align: 'right' });
      doc.text(row.unit, 160, y + 5.5, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(row.total, 191, y + 5.5, { align: 'right' });
    } else {
      doc.setFont('helvetica', 'bold');
      doc.text(row.qty, 191, y + 5.5, { align: 'right' });
    }
    y += 8;
  });

  if (showPrices) {
    // Totals Box
    y += 6;
    if (y > 245) {
      doc.addPage();
      y = 20;
    }

    const subtotalBeforeVat = Number(quote.total_aed) - Number(quote.vat_amount_aed || 0);
    doc.setDrawColor(226, 217, 200);
    doc.line(118, y, 194, y);
    y += 6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(70, 82, 75);
    doc.text('Subtotal (Excl. VAT)', 120, y);
    doc.text(formatPlainAed(subtotalBeforeVat), 192, y, { align: 'right' });
    y += 6;

    doc.text('UAE VAT (5%)', 120, y);
    doc.text(formatPlainAed(quote.vat_amount_aed), 192, y, { align: 'right' });
    y += 4;

    doc.setFillColor(27, 67, 50);
    doc.roundedRect(118, y, 76, 10, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text('TOTAL ESTIMATE', 122, y + 6.7);
    doc.text(formatPlainAed(quote.total_aed), 191, y + 6.7, { align: 'right' });
  } else {
    y += 8;
  }

  // Terms & Footer
  y += 20;
  if (y < 270) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(82, 121, 111);
    doc.text('TERMS & NOTES', 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(105, 114, 110);
    doc.text('• Quote valid for 14 days from issue date. Prices include 5% UAE VAT.', 16, y + 4.5);
    doc.text('• Natural plant heights may vary ±10% based on seasonal nursery availability.', 16, y + 8.5);
    doc.text('• Confirm via WhatsApp (+971 56 509 6880) or info@kahfgreens.ae to schedule site delivery.', 16, y + 12.5);
  }

  doc.setFontSize(7.5);
  doc.setTextColor(130, 136, 133);
  doc.text(
    'Al Kahf Al Akhdar Landscaping and Gardening Works LLC  •  kahfgreens.ae  •  Dubai, UAE',
    105,
    288,
    { align: 'center' }
  );

  doc.save(`${quote.reference_id}.pdf`);
}
