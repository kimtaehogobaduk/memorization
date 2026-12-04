import * as XLSX from "xlsx";
import {
  EXCEL_COLUMN_WIDTHS,
  EXCEL_TEMPLATE_API_URL,
  EXCEL_TEMPLATE_FILENAME,
  EXCEL_TEMPLATE_PUBLIC_URL,
  buildTemplateWorkbookAoa,
} from "@/lib/excelParser";

const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const isIosDevice = (): boolean => {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
};

const isValidXlsxBinary = (bytes: Uint8Array): boolean =>
  bytes.byteLength > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;

const triggerAnchorDownload = (href: string, fileName: string) => {
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.rel = "noopener noreferrer";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    document.body.removeChild(link);
  }, 1500);
};

/** Downloads binary .xlsx bytes using the official OOXML MIME type across desktop and mobile browsers. */
export function downloadXlsxBytes(bytes: Uint8Array, fileName: string) {
  const normalizedName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: XLSX_MIME_TYPE });
  const blobUrl = URL.createObjectURL(blob);
  triggerAnchorDownload(blobUrl, normalizedName);
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
}

/** Builds the standard 12-column workbook bytes when generating client-side exports or offline fallback. */
export function buildXlsxBytesFromAoa(aoa: unknown[][], sheetName = "단어장"): Uint8Array {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = EXCEL_COLUMN_WIDTHS;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer | Uint8Array;
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/**
 * Downloads the exact static template .xlsx bundled in the codebase so all devices
 * receive an identical OOXML workbook file.
 */
export async function downloadStandardVocabularyTemplate(): Promise<void> {
  if (isIosDevice() && typeof navigator !== "undefined" && navigator.onLine) {
    triggerAnchorDownload(EXCEL_TEMPLATE_API_URL, EXCEL_TEMPLATE_FILENAME);
    return;
  }

  for (const url of [EXCEL_TEMPLATE_PUBLIC_URL, EXCEL_TEMPLATE_API_URL]) {
    try {
      const response = await fetch(url, { cache: "no-cache" });
      if (!response.ok) continue;
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!isValidXlsxBinary(bytes)) continue;
      downloadXlsxBytes(bytes, EXCEL_TEMPLATE_FILENAME);
      return;
    } catch {
      // Try next URL or fallback below
    }
  }

  const fallbackBytes = buildXlsxBytesFromAoa(buildTemplateWorkbookAoa(), "단어장");
  downloadXlsxBytes(fallbackBytes, EXCEL_TEMPLATE_FILENAME);
}
