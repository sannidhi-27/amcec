import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface VtuSubjectMark {
  code: string;
  name: string;
  internal: number | null;
  external: number | null;
  total: number | null;
  maxMarks: number;
  result: string;
}

export interface ParsedVtuPdfResult {
  usnDetected: string | null;
  semesterDetected: number | null;
  subjects: VtuSubjectMark[];
  rawTextPreview: string;
}

/**
 * Extracts text from a student's official uploaded VTU Marks Card PDF
 * using PDF.js locally in the browser. Never fabricates any marks.
 */
export async function parseVtuMarksPdf(file: File): Promise<ParsedVtuPdfResult> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';
  const lineRows: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    // Group items by approximate Y position to preserve table rows
    const rowMap = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items as any[]) {
      const str = (item.str || '').trim();
      if (!str) continue;
      const y = Math.round((item.transform?.[5] || 0) / 3) * 3;
      const x = item.transform?.[4] || 0;
      if (!rowMap.has(y)) rowMap.set(y, []);
      rowMap.get(y)!.push({ x, str });
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const cols = rowMap.get(y)!.sort((a, b) => a.x - b.x);
      const line = cols.map((c) => c.str).join('  ');
      lineRows.push(line);
      fullText += line + '\n';
    }
  }

  // Detect VTU USN (e.g. 1AM22CS045 or 1AM21IS012)
  const usnMatch = fullText.match(/\b[1-4][A-Z]{2}[0-9]{2}[A-Z]{2,3}[0-9]{3}\b/i);
  const semMatch = fullText.match(/Semester\s*[:\-]?\s*([1-8])/i);

  // Match typical VTU subject codes: e.g. BCS401, 21CS52, 22MATS11, BCV405A, etc.
  const subjects: VtuSubjectMark[] = [];
  const codeRegex = /\b((?:18|21|22|23|B)[A-Z]{2,5}[0-9]{2,3}[A-Z]?)\b/;

  for (const row of lineRows) {
    const match = row.match(codeRegex);
    if (!match) continue;
    const code = match[1];
    // Skip header/USN false positives
    if (usnMatch && code.toUpperCase() === usnMatch[0].toUpperCase()) continue;

    const afterCode = row.slice(row.indexOf(code) + code.length).trim();
    const nums = Array.from(afterCode.matchAll(/\b(\d{1,3})\b/g)).map((m) => parseInt(m[1], 10));
    const statusMatch = afterCode.match(/\b(P|PASS|F|FAIL|A|ABSENT|W|WITHHELD|X)\b/i);

    // Strip numeric marks and status from subject name
    const firstNumIdx = afterCode.search(/\b\d{1,3}\b/);
    const rawName = (firstNumIdx > 0 ? afterCode.slice(0, firstNumIdx) : afterCode)
      .replace(/\s+/g, ' ')
      .trim();

    if (!rawName && nums.length === 0) continue;

    let internal: number | null = null;
    let external: number | null = null;
    let total: number | null = null;

    if (nums.length >= 3) {
      internal = nums[0];
      external = nums[1];
      total = nums[2];
    } else if (nums.length === 2) {
      internal = nums[0];
      total = nums[1];
    } else if (nums.length === 1) {
      total = nums[0];
    }

    const resToken = statusMatch ? statusMatch[1].toUpperCase() : '';
    const result =
      resToken === 'P' || resToken === 'PASS'
        ? 'PASS'
        : resToken === 'F' || resToken === 'FAIL'
        ? 'FAIL'
        : resToken || 'Uploaded';

    subjects.push({
      code,
      name: rawName || 'Subject (verify name)',
      internal,
      external,
      total,
      maxMarks: 100,
      result,
    });
  }

  return {
    usnDetected: usnMatch ? usnMatch[0].toUpperCase() : null,
    semesterDetected: semMatch ? parseInt(semMatch[1], 10) : null,
    subjects,
    rawTextPreview: fullText.slice(0, 1200),
  };
}
