/**
 * Dedicated Precautions & Care Guidance A4 PDF Generator.
 *
 * Pure browser-compatible Uint8Array PDF 1.4 generator (no Node Buffer dependency).
 * Produces a calm, white-background, APIP-blue accented single-page A4 document
 * containing only collected patient metadata, human-readable confirmed symptoms
 * (without raw internal evidence IDs), severity assessment, grounded precautions,
 * and a clear research-prototype limitation footer.
 */
import { preserveUnicodeText } from './pdf-export';
import type { SimplifiedPrecaution } from '../medassist-precautions/simplified-precautions';

export interface PrecautionsPdfInput {
  sessionDate: string;
  sessionReference: string;
  patientName?: string | null;
  age?: number | null;
  biologicalSex?: 'F' | 'M' | null;
  reportedSeverity?: string | null;
  assessedSeverity: string;
  emergencyOverride?: boolean;
  confirmedSymptoms: string[];
  confirmedDurationNote?: string | null;
  precautions: SimplifiedPrecaution[];
  additionalRedFlags?: string[];
  regionEmergencyLabel?: string;
}

export interface PrecautionsPdfResult {
  bytes: Uint8Array;
  filename: string;
  pageCount: number;
}

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 42;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;
const BOTTOM_SAFETY_Y = 66;

export function formatPrecautionsPdfFilename(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `MedAssist-Precautions-${yyyy}-${mm}-${dd}.pdf`;
}

/**
 * Strip raw internal DDXPlus evidence identifiers (e.g., E_91, E_53) so patients
 * never see raw dataset schema codes inside the precautions document.
 */
export function sanitizeSymptomForPatientPdf(raw: string): string {
  const withoutIds = raw
    .replace(/\[?\bE_\d+(?:_@\d+)?\b\]?\s*[:\-–]?\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const clean = withoutIds || raw.trim();
  return preserveUnicodeText(clean);
}

function pdfHexByte(n: number): string {
  return n.toString(16).padStart(2, '0').toUpperCase();
}

function toPdfAsciiAndSafeString(text: string): string {
  // PDF Type1 /Helvetica operates in WinAnsiEncoding. Keep UTF-8 characters inside
  // ASCII range intact via Standard Parenthetical escaping; append transliteration/gloss
  // from preserveUnicodeText for Indic scripts while stripping unprintable glyphs from WinAnsi.
  const preserved = preserveUnicodeText(text);
  let safe = '';
  for (let i = 0; i < preserved.length; i++) {
    const code = preserved.charCodeAt(i);
    if (code >= 32 && code <= 126) {
      if (preserved[i] === '(' || preserved[i] === ')' || preserved[i] === '\\') {
        safe += `\\${preserved[i]}`;
      } else {
        safe += preserved[i];
      }
    } else if (code === 0x2013 || code === 0x2014) {
      safe += '-';
    } else if (code === 0x2018 || code === 0x2019) {
      safe += "'";
    } else if (code === 0x201c || code === 0x201d) {
      safe += '"';
    } else if (code === 0x2022) {
      safe += '*';
    } else if (code === 0x2713) {
      safe += '[x]';
    } else if (code === 0x00b0) {
      safe += `\\${pdfHexByte(176)}`;
    } else if (code >= 0x0c00 && code <= 0x0c7f) {
      // Skip raw non-WinAnsi Telugu glyph byte while keeping adjacent English/transliteration gloss.
      // preserveUnicodeText always appends [transliteration: english].
    } else {
      safe += ' ';
    }
  }
  return safe.replace(/\s{2,}/g, ' ').trim();
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatSeverityLabel(value?: string | null): string {
  if (!value) return 'Not reported';
  const norm = value.trim().toLowerCase();
  if (norm === 'low') return 'Low';
  if (norm === 'medium') return 'Medium';
  if (norm === 'high') return 'High';
  if (norm === 'extreme') return 'Extreme';
  if (norm === 'unknown') return 'Not sure';
  if (norm === 'unable_to_assess') return 'Inconclusive / Unable to assess';
  return value.trim();
}

export function generatePrecautionsPdf(input: PrecautionsPdfInput): PrecautionsPdfResult {
  const pages: string[][] = [[]];
  let pageIndex = 0;
  let y = A4_HEIGHT - 44;

  const pushCmd = (cmd: string) => {
    pages[pageIndex].push(cmd);
  };

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    options?: { font?: 'F1' | 'F2'; size?: number; color?: string },
  ) => {
    const font = options?.font ?? 'F1';
    const size = options?.size ?? 9.5;
    const color = options?.color ?? '0.12 0.14 0.18';
    const encoded = toPdfAsciiAndSafeString(text);
    pushCmd(`BT /${font} ${size.toFixed(1)} Tf ${color} rg ${x.toFixed(2)} ${yPos.toFixed(2)} Td (${encoded}) Tj ET`);
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, color = '0.84 0.87 0.90', width = 0.75) => {
    pushCmd(`${color} RG ${width.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const drawFooter = (currentPageNum: number, totalPages?: number) => {
    drawLine(MARGIN_X, 54, A4_WIDTH - MARGIN_X, 54, '0.84 0.87 0.90', 0.6);
    drawText(
      'Research prototype limitation: General informational care precautions only. Not clinical triage, medical diagnosis, or a prescription.',
      MARGIN_X,
      41,
      { font: 'F1', size: 7.5, color: '0.35 0.39 0.45' },
    );
    drawText(
      input.regionEmergencyLabel ??
        'If severe or worsening symptoms occur, contact emergency services (112 / 108 in India) or visit the nearest emergency department.',
      MARGIN_X,
      30,
      { font: 'F1', size: 7.5, color: '0.35 0.39 0.45' },
    );
    if (totalPages && totalPages > 1) {
      drawText(`Page ${currentPageNum} of ${totalPages}`, A4_WIDTH - MARGIN_X - 48, 30, {
        font: 'F1',
        size: 7.5,
        color: '0.35 0.39 0.45',
      });
    }
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < BOTTOM_SAFETY_Y) {
      pages.push([]);
      pageIndex += 1;
      y = A4_HEIGHT - 44;
      drawText('MedAssist AI - Precautions and Care Guidance (Continued)', MARGIN_X, y, {
        font: 'F2',
        size: 10,
        color: '0.082 0.396 0.753',
      });
      y -= 10;
      drawLine(MARGIN_X, y, A4_WIDTH - MARGIN_X, y, '0.082 0.396 0.753', 1.0);
      y -= 18;
    }
  };

  // White background and restrained APIP Blue header
  drawText('MedAssist AI', MARGIN_X, y, { font: 'F2', size: 16, color: '0.082 0.396 0.753' });
  drawText('Precautions and Care Guidance', MARGIN_X, y - 18, { font: 'F2', size: 11.5, color: '0.12 0.14 0.18' });

  drawText(`Date: ${input.sessionDate}`, A4_WIDTH - MARGIN_X - 185, y, {
    font: 'F1',
    size: 8.5,
    color: '0.32 0.36 0.42',
  });
  drawText(`Session Ref: ${input.sessionReference}`, A4_WIDTH - MARGIN_X - 185, y - 13, {
    font: 'F1',
    size: 8.5,
    color: '0.32 0.36 0.42',
  });

  y -= 28;
  drawLine(MARGIN_X, y, A4_WIDTH - MARGIN_X, y, '0.082 0.396 0.753', 1.4);
  y -= 20;

  // Section 1: Patient Details (strictly collected fields only; zero fabricated metadata)
  drawText('Patient & Assessment Details', MARGIN_X, y, { font: 'F2', size: 10.5, color: '0.082 0.396 0.753' });
  y -= 15;

  const detailEntries: Array<[string, string]> = [];
  if (input.patientName && input.patientName.trim()) {
    detailEntries.push(['Patient Name', input.patientName.trim()]);
  }
  if (typeof input.age === 'number' && Number.isFinite(input.age) && input.age >= 0) {
    detailEntries.push(['Age', `${input.age} years`]);
  }
  if (input.biologicalSex === 'F' || input.biologicalSex === 'M') {
    detailEntries.push(['Biological Sex', input.biologicalSex === 'F' ? 'Female' : 'Male']);
  }
  detailEntries.push(['User-Reported Severity', formatSeverityLabel(input.reportedSeverity)]);
  detailEntries.push([
    'Symptom-Based Assessment',
    input.emergencyOverride
      ? `${formatSeverityLabel(input.assessedSeverity)} (Emergency Override)`
      : formatSeverityLabel(input.assessedSeverity),
  ]);

  const colMidX = MARGIN_X + CONTENT_WIDTH / 2 - 12;
  for (let i = 0; i < detailEntries.length; i += 2) {
    const left = detailEntries[i];
    const right = detailEntries[i + 1];
    drawText(`${left[0]}:`, MARGIN_X, y, { font: 'F2', size: 9, color: '0.28 0.32 0.38' });
    drawText(left[1], MARGIN_X + 124, y, { font: 'F1', size: 9, color: '0.12 0.14 0.18' });
    if (right) {
      drawText(`${right[0]}:`, colMidX, y, { font: 'F2', size: 9, color: '0.28 0.32 0.38' });
      drawText(right[1], colMidX + 146, y, { font: 'F1', size: 9, color: '0.12 0.14 0.18' });
    }
    y -= 14;
  }

  y -= 6;
  drawLine(MARGIN_X, y, A4_WIDTH - MARGIN_X, y, '0.88 0.90 0.93', 0.6);
  y -= 18;

  // Section 2: Confirmed Symptoms Only
  drawText('Reported & Confirmed Symptoms', MARGIN_X, y, { font: 'F2', size: 10.5, color: '0.082 0.396 0.753' });
  y -= 15;

  const cleanSymptoms = input.confirmedSymptoms
    .map(sanitizeSymptomForPatientPdf)
    .filter(Boolean);

  if (cleanSymptoms.length === 0) {
    drawText('No specific symptoms were confirmed in this session.', MARGIN_X, y, {
      font: 'F1',
      size: 9.2,
      color: '0.32 0.36 0.42',
    });
    y -= 15;
  } else {
    for (const symptom of cleanSymptoms) {
      const wrapped = wrapLines(`- ${symptom}`, 92);
      ensureSpace(wrapped.length * 13 + 2);
      for (let i = 0; i < wrapped.length; i++) {
        drawText(wrapped[i], i === 0 ? MARGIN_X + 4 : MARGIN_X + 14, y, {
          font: 'F1',
          size: 9.3,
          color: '0.12 0.14 0.18',
        });
        y -= 12.5;
      }
    }
  }

  if (input.confirmedDurationNote && input.confirmedDurationNote.trim()) {
    const contextLines = wrapLines(`Context: ${input.confirmedDurationNote.trim()}`, 92);
    ensureSpace(contextLines.length * 13);
    for (const line of contextLines) {
      drawText(line, MARGIN_X + 4, y, { font: 'F1', size: 8.8, color: '0.28 0.32 0.38' });
      y -= 12;
    }
  }

  y -= 6;
  drawLine(MARGIN_X, y, A4_WIDTH - MARGIN_X, y, '0.88 0.90 0.93', 0.6);
  y -= 18;

  // Section 3: Recommended Precautions & Escalation Guidance
  ensureSpace(34);
  drawText('Recommended Precautions & Care Guidance', MARGIN_X, y, {
    font: 'F2',
    size: 10.5,
    color: '0.082 0.396 0.753',
  });
  y -= 16;

  if (input.emergencyOverride || input.assessedSeverity.toLowerCase() === 'extreme') {
    const urgentLines = wrapLines(
      'PRIORITY WARNING: Immediate emergency care is advised. Home precautions must NOT delay ambulance contact (108 / 112) or emergency department evaluation.',
      90,
    );
    ensureSpace(urgentLines.length * 13 + 4);
    for (const line of urgentLines) {
      drawText(line, MARGIN_X + 2, y, { font: 'F2', size: 9.3, color: '0.72 0.11 0.11' });
      y -= 13;
    }
    y -= 4;
  }

  const allPrecautions: Array<{ text: string; isWarning?: boolean }> = [...input.precautions];
  if (input.additionalRedFlags && input.additionalRedFlags.length > 0) {
    for (const rf of input.additionalRedFlags) {
      if (!allPrecautions.some(p => p.text.toLowerCase() === rf.trim().toLowerCase())) {
        allPrecautions.push({ text: rf.trim(), isWarning: true });
      }
    }
  }

  if (allPrecautions.length === 0) {
    drawText('- Monitor symptoms carefully and consult a licensed healthcare professional if concerns persist.', MARGIN_X + 4, y, {
      font: 'F1',
      size: 9.3,
    });
    y -= 14;
  } else {
    for (const item of allPrecautions) {
      const prefix = item.isWarning ? '! ' : '- ';
      const wrapped = wrapLines(`${prefix}${item.text}`, 92);
      ensureSpace(wrapped.length * 13 + 3);
      for (let i = 0; i < wrapped.length; i++) {
        drawText(wrapped[i], i === 0 ? MARGIN_X + 4 : MARGIN_X + 14, y, {
          font: item.isWarning ? 'F2' : 'F1',
          size: 9.2,
          color: item.isWarning ? '0.68 0.12 0.12' : '0.12 0.14 0.18',
        });
        y -= 12.8;
      }
      y -= 2;
    }
  }

  const totalPages = pages.length;
  for (let p = 0; p < totalPages; p++) {
    pageIndex = p;
    drawFooter(p + 1, totalPages);
  }

  // Assemble clean PDF 1.4 binary via TextEncoder (zero Node Buffer usage)
  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogObjId = 1;
  const pagesObjId = 2;
  const fontRegularId = 3;
  const fontBoldId = 4;

  // Placeholder slots 1..4
  addObject('');
  addObject('');
  addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageObjIds: number[] = [];
  for (const pageCmds of pages) {
    const streamData = pageCmds.join('\n');
    const contentId = addObject(
      `<< /Length ${new TextEncoder().encode(streamData).length} >>\nstream\n${streamData}\nendstream`,
    );
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${A4_WIDTH.toFixed(2)} ${A4_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageObjIds.push(pageId);
  }

  objects[catalogObjId - 1] = `<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`;
  objects[pagesObjId - 1] = `<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;

  const encoder = new TextEncoder();
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  let byteOffset = encoder.encode(pdf).length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const chunk = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    pdf += chunk;
    byteOffset += encoder.encode(chunk).length;
  }

  const xrefOffset = byteOffset;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return {
    bytes: encoder.encode(pdf),
    filename: formatPrecautionsPdfFilename(),
    pageCount: totalPages,
  };
}
