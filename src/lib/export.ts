import Papa from 'papaparse';
import * as XLSX from 'xlsx';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCSV(filename: string, rows: Record<string, string | number | null>[]): void {
  const csv = Papa.unparse(rows, { delimiter: ';' });
  downloadBlob(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }), `${filename}.csv`);
}

export function exportExcel(filename: string, rows: Record<string, string | number | null>[], sheetName = 'Rapport'): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportSlug(parts: string[]): string {
  const today = new Date().toISOString().slice(0, 10);
  return `${parts.join('_').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${today}`;
}
