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
}

async function waitForImages(root: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(
    [...root.querySelectorAll('img')].map((img) => img.decode().catch(() => undefined)),
  );
}

/** Renders all 12 months off-screen, captures each as an image and joins them into one PDF. */
export async function downloadYearPdf({ year, specialDays, lang, names, labels, title }: Options) {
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

    for (const el of container.querySelectorAll<HTMLElement>('.print-month')) {
      const canvas = await html2canvas(el, { scale: 1.6, backgroundColor: '#ffffff' });
      const heightMm = (PAGE_WIDTH_MM * canvas.height) / canvas.width;
      const image = canvas.toDataURL('image/jpeg', 0.9);
      if (!pdf) {
        pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: [PAGE_WIDTH_MM, heightMm] });
        pdf.setProperties({ title });
      } else {
        pdf.addPage([PAGE_WIDTH_MM, heightMm], 'p');
      }
      pdf.addImage(image, 'JPEG', 0, 0, PAGE_WIDTH_MM, heightMm);
    }
    if (!pdf) return;

    const fileName = `Hiru_Calendar_${year}.pdf`;
    if (Capacitor.isNativePlatform()) {
      // WebViews can't "download": save to the app cache, then open the share sheet.
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);
      const data = pdf.output('datauristring').split(',')[1];
      const { uri } = await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
      await Share.share({ title, files: [uri] });
    } else {
      pdf.save(fileName);
    }
  } finally {
    root.unmount();
    container.remove();
  }
}
