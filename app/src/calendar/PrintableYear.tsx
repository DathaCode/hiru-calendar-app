import { localize, type Language, type SpecialDay } from '../content/types';
import type { DateNames } from '../i18n/dates';
import { buildMonthGrid } from './grid';

export interface PrintLabels {
  poya: string;
  holiday: string;
  mercantile: string;
  badgePoya: string;
  badgeMerc: string;
}

interface Props {
  year: number;
  specialDays: Map<string, SpecialDay[]>;
  lang: Language;
  names: DateNames;
  labels: PrintLabels;
}

/** Twelve print-styled months, always light, captured one by one into the PDF. */
export default function PrintableYear({ year, specialDays, lang, names, labels }: Props) {
  return (
    <>
      {Array.from({ length: 12 }, (_, month) => (
        <section className="print-month" key={month}>
          <header className="print-header">
            <div className="print-logos">
              <img src="assets/logo.png" alt="" />
              <img src="assets/hiru_fm_logo.png" alt="" />
            </div>
            <h1>
              {names.months[month]} <span>{year}</span>
            </h1>
          </header>
          <div className="print-weekdays">
            {names.weekdaysShort.map((w, i) => (
              <div key={i} className={i >= 5 ? 'weekend' : undefined}>
                {w}
              </div>
            ))}
          </div>
          <div className="print-grid">
            {buildMonthGrid(year, month).map((cell) => {
              const items = cell.inMonth ? specialDays.get(cell.iso) ?? [] : [];
              const isPoya = items.some((d) => d.type === 'poya');
              const isHoliday = items.some((d) => d.type === 'holiday');
              const isMerc = items.some((d) => d.mercantile);
              const cls = [
                'print-day',
                !cell.inMonth && 'out',
                cell.weekend && 'weekend',
                isPoya && 'poya',
                isHoliday && 'holiday',
                isMerc && 'merc',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <div key={cell.iso} className={cls}>
                  <div className="num">{cell.day}</div>
                  <div className="badges">
                    {isPoya && <span className="b-poya">{labels.badgePoya}</span>}
                    {isMerc && <span className="b-merc">{labels.badgeMerc}</span>}
                  </div>
                  {items.map((d, i) => (
                    <div key={i} className="name">
                      {localize(d.name, lang)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          <footer className="print-footer">
            <div className="print-legend">
              <span><i className="poya" />{labels.poya}</span>
              <span><i className="holiday" />{labels.holiday}</span>
              <span><i className="merc" />{labels.mercantile}</span>
            </div>
            <img className="print-footer-img" src="assets/footer.png" alt="" />
          </footer>
        </section>
      ))}
    </>
  );
}
