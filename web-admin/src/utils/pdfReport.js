import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatDateTime,
  formatElapsedTime,
  getTodayLocalISO
} from '../services/voluntariadoService';

function cleanPdfText(value, fallback = '-') {
  if (value === null || value === undefined) return fallback;
  const normalized = String(value)
    .replace(/\u2022/g, '-')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
  return normalized || fallback;
}

function getCategoryRgb(categoria) {
  switch (categoria) {
    case 'Ambiental':
      return [46, 125, 50];
    case 'Educativo':
      return [25, 118, 210];
    case 'Social':
      return [123, 31, 162];
    case 'Salud':
      return [211, 47, 47];
    default:
      return [194, 24, 91];
  }
}

function buildSafeFilename(titulo) {
  const slug = String(titulo || 'programa')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `Reporte_Voluntariado_${slug || 'UNAMAD'}_${getTodayLocalISO()}.pdf`;
}

/**
 * Genera y descarga un reporte oficial en PDF con los datos completos
 * del programa de voluntariado y la nómina de estudiantes inscritos.
 */
export function exportProgramReportPdf(programa, participants = [], generatedBy = '') {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const nowMs = Date.now();
  const emissionText = cleanPdfText(formatDateTime(nowMs));

  // Colors
  const primaryRgb = [194, 24, 91];
  const primaryDarkRgb = [136, 16, 63];
  const accentRgb = [245, 124, 0];
  const textMainRgb = [15, 23, 42];
  const textMutedRgb = [100, 116, 139];
  const borderRgb = [226, 232, 240];
  const bgLightRgb = [248, 250, 252];

  // --- Institutional Header Banner ---
  doc.setFillColor(...primaryDarkRgb);
  doc.rect(0, 0, pageWidth, 29, 'F');
  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth * 0.65, 29, 'F');
  doc.setFillColor(...accentRgb);
  doc.rect(0, 29, pageWidth, 1.8, 'F');

  // Monogram badge
  doc.setFillColor(...accentRgb);
  doc.roundedRect(marginX, 6.5, 15, 15, 3, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text('UN', marginX + 7.5, 15.8, { align: 'center' });

  // Institutional text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('UNIVERSIDAD NACIONAL AMAZÓNICA DE MADRE DE DIOS', marginX + 19, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(252, 228, 236);
  doc.text(
    'Dirección de Proyección Social y Extensión Universitaria (DPSEU)',
    marginX + 19,
    16.5
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(255, 224, 178);
  doc.text(
    'REPORTE DE PROGRAMA DE VOLUNTARIADO Y NÓMINA DE ESTUDIANTES',
    marginX + 19,
    22
  );

  // Emission date (top right)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(252, 228, 236);
  doc.text('Fecha de emisión:', pageWidth - marginX, 12.5, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text(emissionText, pageWidth - marginX, 17.5, { align: 'right' });

  // --- Title & Badges ---
  let y = 37;
  const catLabel = cleanPdfText(programa.categoria, 'Voluntariado');
  const estadoLabel = cleanPdfText(programa.estado, 'Activo');
  const catRgb = getCategoryRgb(programa.categoria);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const catW = doc.getTextWidth(catLabel) + 8;
  doc.setFillColor(...catRgb);
  doc.roundedRect(marginX, y - 4.2, catW, 5.8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(catLabel, marginX + 4, y - 0.3);

  const estadoText = `Estado: ${estadoLabel}`;
  const estW = doc.getTextWidth(estadoText) + 8;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(...borderRgb);
  doc.roundedRect(marginX + catW + 3, y - 4.2, estW, 5.8, 2, 2, 'FD');
  doc.setTextColor(...textMainRgb);
  doc.text(estadoText, marginX + catW + 7, y - 0.3);

  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...textMainRgb);
  const titleLines = doc.splitTextToSize(
    cleanPdfText(programa.titulo, 'Programa de Voluntariado'),
    contentWidth
  );
  doc.text(titleLines, marginX, y);
  y += titleLines.length * 6.2 + 2;

  // --- Program Metadata Box ---
  const cuposTotales = Number(programa.cuposTotales || programa.cupos || 0);
  const cuposLibres = Number(programa.cupos ?? 0);
  const inscritosCount = participants.length;

  const metaLeft = [
    ['Organizador / Escuela', cleanPdfText(programa.organizador)],
    ['Cronograma (Fecha y Hora)', cleanPdfText(programa.fecha)],
    ['Modalidad', cleanPdfText(programa.modalidad, 'Presencial')]
  ];
  const metaRight = [
    ['Lugar de Ejecución', cleanPdfText(programa.lugar)],
    ['Horas de Proyección Social', `${Number(programa.horas || 0)} horas`],
    ['Cupos del Programa', `${inscritosCount} inscritos / ${cuposTotales} totales (${cuposLibres} libres)`]
  ];

  const colWidth = (contentWidth - 12) / 2;
  const col1X = marginX + 4;
  const col2X = marginX + 4 + colWidth + 4;

  // Pre-calculate heights for wrapped metadata & description
  doc.setFontSize(8.8);
  const rowHeights = metaLeft.map((leftItem, idx) => {
    const rightItem = metaRight[idx];
    const lLines = doc.splitTextToSize(leftItem[1], colWidth);
    const rLines = doc.splitTextToSize(rightItem[1], colWidth);
    return Math.max(lLines.length, rLines.length) * 4.2 + 5.2;
  });
  const gridHeight = rowHeights.reduce((acc, h) => acc + h, 0);

  const descText = cleanPdfText(programa.descripcion, 'Sin descripción registrada.');
  const descLines = doc.splitTextToSize(descText, contentWidth - 8);
  const reqText = programa.requisitos ? cleanPdfText(programa.requisitos, '') : '';
  const reqLines = reqText ? doc.splitTextToSize(reqText, contentWidth - 8) : [];

  const descBlockH = 5.5 + descLines.length * 4.1;
  const reqBlockH = reqLines.length > 0 ? 5.5 + reqLines.length * 4.1 + 2 : 0;
  const infoBoxHeight = 6 + gridHeight + 4 + descBlockH + reqBlockH + 4;

  doc.setFillColor(...bgLightRgb);
  doc.setDrawColor(...borderRgb);
  doc.roundedRect(marginX, y, contentWidth, infoBoxHeight, 3, 3, 'FD');

  let curY = y + 6;
  metaLeft.forEach((leftItem, idx) => {
    const rightItem = metaRight[idx];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...textMutedRgb);
    doc.text(leftItem[0].toUpperCase(), col1X, curY);
    doc.text(rightItem[0].toUpperCase(), col2X, curY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...textMainRgb);
    const lLines = doc.splitTextToSize(leftItem[1], colWidth);
    const rLines = doc.splitTextToSize(rightItem[1], colWidth);
    doc.text(lLines, col1X, curY + 4);
    doc.text(rLines, col2X, curY + 4);

    curY += rowHeights[idx];
  });

  // Hairline divider inside box
  doc.setDrawColor(...borderRgb);
  doc.line(marginX + 4, curY - 1, marginX + contentWidth - 4, curY - 1);
  curY += 3.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...textMutedRgb);
  doc.text('DESCRIPCIÓN DE LA ACTIVIDAD', col1X, curY);
  curY += 4.2;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...textMainRgb);
  doc.text(descLines, col1X, curY);
  curY += descLines.length * 4.1;

  if (reqLines.length > 0) {
    curY += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...textMutedRgb);
    doc.text('REQUISITOS / IMPLEMENTOS', col1X, curY);
    curY += 4.2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(...textMainRgb);
    doc.text(reqLines, col1X, curY);
  }

  y += infoBoxHeight + 6;

  // --- Participation Summary KPI Strip ---
  const completadosCount = participants.filter(
    (p) => (p.estadoParticipacion || 'Activo') === 'Completado'
  ).length;
  const activosCount = participants.length - completadosCount;
  const horasTotales = participants.reduce((acc, p) => {
    const h = p.horasAcreditadas ?? p.programaHoras ?? programa.horas ?? 0;
    return acc + Number(h || 0);
  }, 0);

  const kpiItems = [
    { label: 'Total Inscritos', value: String(participants.length), color: primaryRgb },
    { label: 'Participantes Activos', value: String(activosCount), color: [25, 118, 210] },
    { label: 'Acreditados / Completados', value: String(completadosCount), color: [46, 125, 50] },
    { label: 'Horas Comprometidas', value: `${horasTotales} h`, color: accentRgb }
  ];

  const kpiGap = 3.5;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpiH = 16;

  kpiItems.forEach((item, idx) => {
    const kx = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...borderRgb);
    doc.roundedRect(kx, y, kpiW, kpiH, 2.5, 2.5, 'FD');

    doc.setFillColor(...item.color);
    doc.rect(kx, y + 2, 1.4, kpiH - 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...textMainRgb);
    doc.text(item.value, kx + 5, y + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...textMutedRgb);
    doc.text(item.label, kx + 5, y + 12.8);
  });

  y += kpiH + 8;

  // --- Section Title: Enrolled Students List ---
  doc.setFillColor(...primaryRgb);
  doc.rect(marginX, y - 3.6, 2.4, 5.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textMainRgb);
  doc.text(`Nómina de Estudiantes Inscritos (${participants.length})`, marginX + 5, y);
  y += 4.5;

  let finalY = y;

  if (participants.length === 0) {
    doc.setFillColor(...bgLightRgb);
    doc.setDrawColor(...borderRgb);
    doc.roundedRect(marginX, y, contentWidth, 18, 3, 3, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.2);
    doc.setTextColor(...textMutedRgb);
    doc.text(
      'No se registran estudiantes inscritos en este programa hasta la fecha de emisión del reporte.',
      pageWidth / 2,
      y + 10.5,
      { align: 'center' }
    );
    finalY = y + 22;
  } else {
    const tableBody = participants.map((p, index) => {
      const perfil = p.perfilEstudiante || {};
      const codigo = cleanPdfText(perfil.codigoEstudiante || p.codigoEstudiante);
      const nombre = cleanPdfText(perfil.nombres || p.estudianteNombre, 'Estudiante');
      const contactoExtra = perfil.telefono
        ? `Tel: ${cleanPdfText(perfil.telefono)}`
        : perfil.correoContacto
        ? cleanPdfText(perfil.correoContacto)
        : '';
      const estudianteCell = contactoExtra ? `${nombre}\n${contactoExtra}` : nombre;

      const escuela = cleanPdfText(perfil.escuelaProfesional || p.escuelaProfesional);
      const ciclo = perfil.ciclo ? cleanPdfText(perfil.ciclo, '') : '';
      const escuelaCell = ciclo ? `${escuela}\n${ciclo}` : escuela;

      const fechaIngreso = cleanPdfText(formatDateTime(p.inscritoEn));
      const tiempoLleva = cleanPdfText(formatElapsedTime(p.inscritoEn, nowMs));
      const estado = cleanPdfText(p.estadoParticipacion, 'Activo');
      const horas = Number(p.horasAcreditadas ?? p.programaHoras ?? programa.horas ?? 0);

      return [
        String(index + 1),
        codigo,
        estudianteCell,
        escuelaCell,
        fechaIngreso,
        tiempoLleva,
        `${estado}\n${horas} h`
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [
        [
          'N°',
          'Código',
          'Estudiante',
          'Escuela Profesional / Ciclo',
          'Fecha Inscripción',
          'Tiempo Inscrito',
          'Estado / Horas'
        ]
      ],
      body: tableBody,
      theme: 'grid',
      margin: { left: marginX, right: marginX, bottom: 20 },
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2.4,
        textColor: [30, 41, 59],
        lineColor: borderRgb,
        lineWidth: 0.2,
        valign: 'middle',
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.8,
        halign: 'left'
      },
      alternateRowStyles: {
        fillColor: bgLightRgb
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 21, fontStyle: 'bold' },
        2: { cellWidth: 42 },
        3: { cellWidth: 40 },
        4: { cellWidth: 26 },
        5: { cellWidth: 23 },
        6: { cellWidth: 21, halign: 'center' }
      }
    });

    finalY = (doc.lastAutoTable?.finalY || y) + 10;
  }

  // --- Signatures Section ---
  if (finalY + 34 > pageHeight - 16) {
    doc.addPage();
    finalY = 30;
  } else {
    finalY += 12;
  }

  const sigLineW = 66;
  const leftSigCenter = marginX + 38;
  const rightSigCenter = pageWidth - marginX - 38;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(leftSigCenter - sigLineW / 2, finalY, leftSigCenter + sigLineW / 2, finalY);
  doc.line(rightSigCenter - sigLineW / 2, finalY, rightSigCenter + sigLineW / 2, finalY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...textMainRgb);
  doc.text('Responsable del Programa', leftSigCenter, finalY + 4.5, { align: 'center' });
  doc.text('Dirección de Proyección Social', rightSigCenter, finalY + 4.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...textMutedRgb);
  const orgShort = cleanPdfText(programa.organizador, 'UNAMAD').slice(0, 44);
  doc.text(orgShort, leftSigCenter, finalY + 8.5, { align: 'center' });
  doc.text('DPSEU - UNAMAD', rightSigCenter, finalY + 8.5, { align: 'center' });

  // --- Footer on every page ---
  const totalPages = doc.getNumberOfPages();
  const footerLeft = cleanPdfText(
    `DPSEU - UNAMAD | Gestión de Voluntariados${generatedBy ? ` | Emitido por: ${generatedBy}` : ''}`
  );

  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...borderRgb);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...textMutedRgb);
    doc.text(footerLeft, marginX, pageHeight - 8.5);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right'
    });
  }

  doc.save(buildSafeFilename(programa.titulo));
}
