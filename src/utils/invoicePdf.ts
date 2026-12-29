import { jsPDF } from 'jspdf';
import { InvoiceRecord, WorkshopDetails } from '../types';
import { formatDateShort, formatINRForPdf } from './format';

export function downloadInvoicePdf(
  invoice: InvoiceRecord,
  workshop: WorkshopDetails
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2; // 178mm

  // Top dark navy header band matching GarageFlow branding
  doc.setFillColor(11, 25, 44); // #0B192C
  doc.rect(0, 0, pageWidth, 40, 'F');

  // Blue accent rule under header
  doc.setFillColor(29, 78, 216); // #1D4ED8
  doc.rect(0, 40, pageWidth, 1.8, 'F');

  // Garage Name & Contact in Header
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text(workshop.name || 'GarageFlow Motors', marginX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225); // slate-300
  const addressLines = doc.splitTextToSize(workshop.address || '', 108);
  doc.text(addressLines.slice(0, 2), marginX, 23);

  const contactLine = [workshop.phone, workshop.email]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    doc.text(contactLine, marginX, addressLines.length > 1 ? 32.5 : 29.5);
  }
  if (workshop.gstNumber) {
    doc.text(`GSTIN: ${workshop.gstNumber}`, marginX, 36.8);
  }

  // Invoice Title & Meta on right side of Header
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('INVOICE', pageWidth - marginX, 16, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(226, 232, 240);
  doc.text(invoice.invoiceNumber, pageWidth - marginX, 23, { align: 'right' });
  doc.text(`Date: ${formatDateShort(invoice.invoiceDate)}`, pageWidth - marginX, 29, {
    align: 'right',
  });
  if (invoice.jobId) {
    doc.text(`Job ID: ${invoice.jobId}`, pageWidth - marginX, 35, {
      align: 'right',
    });
  }

  // Customer & Vehicle Two-Column Details
  let y = 52;
  doc.setTextColor(100, 116, 139); // slate-500
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('BILLED TO', marginX, y);
  doc.text('VEHICLE DETAILS', pageWidth / 2 + 6, y);

  y += 6;
  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(invoice.customerName || '—', marginX, y);
  doc.text(invoice.vehicleRegistration || '—', pageWidth / 2 + 6, y);

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text(invoice.customerPhone || '—', marginX, y);
  doc.text(invoice.vehicleModel || 'Motorcycle', pageWidth / 2 + 6, y);

  // Hairline divider
  y += 9;
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.4);
  doc.line(marginX, y, pageWidth - marginX, y);

  // Repair Job Description Block
  y += 9;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('REPAIR JOB DESCRIPTION', marginX, y);

  y += 6;
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const descLines = doc.splitTextToSize(
    invoice.jobDescription || 'General motorcycle servicing and inspection.',
    contentWidth
  );
  doc.text(descLines, marginX, y);
  y += descLines.length * 5.2 + 8;

  // Charges Table Header
  doc.setFillColor(248, 250, 252); // slate-50
  doc.rect(marginX, y, contentWidth, 10, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.line(marginX, y + 10, pageWidth - marginX, y + 10);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('DESCRIPTION', marginX + 3, y + 6.5);
  doc.text('AMOUNT', pageWidth - marginX - 3, y + 6.5, { align: 'right' });

  // Parts Row
  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Spare Parts & Consumables Charges', marginX + 3, y + 7.5);
  doc.text(formatINRForPdf(invoice.partsCharges), pageWidth - marginX - 3, y + 7.5, {
    align: 'right',
  });
  y += 11.5;
  doc.line(marginX, y, pageWidth - marginX, y);

  // Labour Row
  doc.text('Service & Labour Charges', marginX + 3, y + 7.5);
  doc.text(formatINRForPdf(invoice.labourCharges), pageWidth - marginX - 3, y + 7.5, {
    align: 'right',
  });
  y += 11.5;
  doc.line(marginX, y, pageWidth - marginX, y);

  // Summary Block aligned right
  y += 10;
  const summaryLabelX = pageWidth - marginX - 72;
  const summaryValueX = pageWidth - marginX - 3;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Total Amount', summaryLabelX, y);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(formatINRForPdf(invoice.totalAmount), summaryValueX, y, {
    align: 'right',
  });

  y += 7.5;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Advance / Paid', summaryLabelX, y);
  doc.setTextColor(22, 101, 52); // emerald-800
  doc.text(`- ${formatINRForPdf(invoice.advancePayment)}`, summaryValueX, y, {
    align: 'right',
  });

  // Balance Due Highlight Box
  y += 6;
  doc.setFillColor(241, 245, 249); // slate-100
  doc.rect(summaryLabelX - 4, y, 79, 12, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 25, 44);
  doc.text('Balance Due', summaryLabelX, y + 7.8);
  doc.setTextColor(invoice.balanceDue === 0 ? 22 : 29, invoice.balanceDue === 0 ? 101 : 78, invoice.balanceDue === 0 ? 52 : 216);
  doc.text(formatINRForPdf(invoice.balanceDue), summaryValueX, y + 7.8, {
    align: 'right',
  });

  // Status text on left side aligned with summary
  const statusLabel =
    invoice.balanceDue <= 0
      ? 'PAID IN FULL'
      : invoice.advancePayment > 0
      ? 'PARTIALLY PAID'
      : 'PAYMENT PENDING';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  if (invoice.balanceDue <= 0) {
    doc.setTextColor(22, 101, 52);
  } else if (invoice.advancePayment > 0) {
    doc.setTextColor(180, 83, 9);
  } else {
    doc.setTextColor(185, 28, 28);
  }
  doc.text(`STATUS: ${statusLabel}`, marginX, y - 4);

  // Notes section
  if (invoice.notes) {
    y += 26;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('NOTES & TERMS', marginX, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(invoice.notes, contentWidth);
    doc.text(noteLines, marginX, y);
  }

  // Signature Footer pinned near bottom
  const footerY = 262;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, footerY, marginX + 52, footerY);
  doc.line(pageWidth - marginX - 52, footerY, pageWidth - marginX, footerY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Customer Signature', marginX, footerY + 5);
  doc.text('Authorized Workshop Sign', pageWidth - marginX, footerY + 5, {
    align: 'right',
  });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated by ${workshop.name || 'GarageFlow'}  |  Thank you for your business.`,
    pageWidth / 2,
    282,
    { align: 'center' }
  );

  const safeReg = (invoice.vehicleRegistration || 'invoice').replace(
    /[^A-Za-z0-9-_]/g,
    ''
  );
  doc.save(`${invoice.invoiceNumber}_${safeReg}.pdf`);
}
