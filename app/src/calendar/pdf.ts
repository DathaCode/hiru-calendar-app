import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import type { Language, SpecialDay } from '../content/types';
import type { DateNames } from '../i18n/dates';
import PrintableYear, { type PrintLabels } from './PrintableYear';
import './print.css';

interface Options {
  year: number;
  specialDays: Map<string, SpecialDay[]>;
  lang: Language;
  names: DateNames;
  labels: PrintLabels;
  title: string;
  /** Called with the number of months done (0 to 12). */
  onProgress?: (done: number, total: number) => void;
}

/** Where the PDF ended up: shared through the share sheet, or saved in Documents. */
export type PdfResult = 'shared' | 'saved' | 'downloaded' | 'none';

/** Gives the WebView a moment to repaint (and the progress text to update) between months. */
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

async function waitForImages(root: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(
    [...root.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined)),
  );
}

/** Renders all 12 months off-screen, captures each as an image and joins them into one PDF. */
export async function downloadYearPdf({ year, specialDays, lang, names, labels, title, onProgress }: Options): Promise<PdfResult> {
  // Loaded only when needed, to keep app start-up fast.
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas-pro'),
  ]);

  const container = document.createElement('div');
  container.className = 'print-root';
  document.body.appendChild(container);
  const root = createRoot(container);

  try {
    flushSync(() => {
      root.render(createElement(PrintableYear, { year, specialDays, lang, names, labels }));
    });
    await waitForImages(container);

    const PAGE_WIDTH_MM = 210; // A4 width
    let pdf: InstanceType<typeof jsPDF> | null = null;

    const months = [...container.querySelectorAll<HTMLElement>('.print-month')];
    onProgress?.(0, months.length);
    for (const [i, el] of months.entries()) {
      await nextFrame();
      // 1.4x keeps text sharp when printed and stays within memory on low-end phones.
      const canvas = await html2canvas(el, { scale: 1.4, backgroundColor: '#ffffff' });
      const heightMm = (PAGE_WIDTH_MM * canvas.height) / canvas.width;
      const image = canvas.toDataURL('image/jpeg', 0.9);
      if (!pdf) {
        pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: [PAGE_WIDTH_MM, heightMm] });
        pdf.setProperties({ title });
      } else {
        pdf.addPage([PAGE_WIDTH_MM, heightMm], 'p');
      }
      pdf.addImage(image, 'JPEG', 0, 0, PAGE_WIDTH_MM, heightMm);
      canvas.width = canvas.height = 0; // free the bitmap now, not at garbage collection
      onProgress?.(i + 1, months.length);
    }
    if (!pdf) return 'none';

    const fileName = `Hiru_Calendar_${year}.pdf`;
    if (Capacitor.isNativePlatform()) {
      // WebViews can't "download": save to the app cache, then open the share sheet.
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);
      const data = pdf.output('datauristring').split(',')[1];
      const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
      try {
        await Share.share({ title, files: [uri], dialogTitle: title });
        return 'shared';
      } catch (err) {
        if (/cancel/i.test(String(err))) return 'shared';
        // No share sheet (or it failed): keep a copy in Documents instead.
        console.warn('[pdf] share failed, saving to Documents', err);
        await Filesystem.writeFile({ path: fileName, data, directory: Directory.Documents, recursive: true });
        return 'saved';
      }
    }
    pdf.save(fileName);
    return 'downloaded';
  } finally {
    root.unmount();
    container.remove();
  }
}
