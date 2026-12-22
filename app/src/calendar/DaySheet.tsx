import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonModal,
  IonTextarea,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import { addOutline, alarmOutline, createOutline, sparkles } from 'ionicons/icons';
import i18n from '../i18n';
import { useEventsOn } from '../content/hooks';
import { localize, type Language, type SpecialDay } from '../content/types';
import { mondayIndex, useDateNames } from '../i18n/dates';
import { deleteNote, newNoteId, saveNote, useNotesByDate, type Note } from '../notes/notes';
import { noteKey, noteReminder } from '../reminders/builders';
import { cancelReminder, setReminder } from '../reminders/reminders';
import { formatTime } from '../time';

interface Props {
  /** YYYY-MM-DD, or null when closed. */
  date: string | null;
  items: SpecialDay[];
  today: string;
  lang: Language;
  onClose: () => void;
}

const DAY_MS = 86_400_000;
const NOTE_MAX = 1000;

function daysBetween(fromIso: string, toIso: string): number {
  // Noon avoids daylight-saving edge cases.
  const a = new Date(`${fromIso}T12:00:00`).getTime();
  const b = new Date(`${toIso}T12:00:00`).getTime();
  return Math.round((b - a) / DAY_MS);
}

/** Bottom sheet with the details of one day: special days, Hiru events and personal notes. */
export default function DaySheet({ date, items, today, lang, onClose }: Props) {
  const { t } = useTranslation();
  const router = useIonRouter();
  const [toast] = useIonToast();
  const modal = useRef<HTMLIonModalElement>(null);
  const d = date ? new Date(`${date}T00:00:00`) : null;
  const diff = date ? daysBetween(today, date) : 0;
  const names = useDateNames();
  const events = useEventsOn(date ?? '');
  const notes = useNotesByDate().get(date ?? '') ?? [];
  const [editing, setEditing] = useState<Note | null>(null);

  const startEdit = (note?: Note) => {
    setEditing(note ?? { id: newNoteId(), date: date!, text: '', updatedAt: '' });
    void modal.current?.setCurrentBreakpoint(0.9);
  };

  const save = async (note: Note) => {
    const text = note.text.trim().slice(0, NOTE_MAX);
    if (!text) return;
    const saved: Note = { ...note, text, updatedAt: new Date().toISOString() };
    await saveNote(saved);
    setEditing(null);
    if (saved.remindAt) {
      const result = await setReminder(noteReminder({ ...saved, time: saved.remindAt }, i18n.getFixedT(lang)));
      if (result !== 'set') void toast({ message: t(`reminders.${result}`), duration: 2500 });
    } else {
      await cancelReminder(noteKey(saved.id));
    }
  };

  const remove = async (note: Note) => {
    await deleteNote(note.id);
    await cancelReminder(noteKey(note.id));
    setEditing(null);
  };

  const openEvent = (id: string) => {
    onClose();
    router.push(`/events/${id}`);
  };

  const nothing = items.length === 0 && events.length === 0 && notes.length === 0 && !editing;

  return (
    <IonModal
      ref={modal}
      isOpen={!!date}
      onDidDismiss={() => {
        setEditing(null);
        onClose();
      }}
      initialBreakpoint={0.5}
      breakpoints={[0, 0.5, 0.9]}
      handleBehavior="cycle"
      className="day-sheet"
    >
      <IonContent className="ion-padding">
        {d && (
          <div className="day-sheet-body">
            <div className="day-sheet-head">
              <div className="day-sheet-num">{d.getDate()}</div>
              <div>
                <div className="day-sheet-weekday">{names.weekdaysLong[mondayIndex(d)]}</div>
                <div className="day-sheet-month">{names.monthYear(d.getMonth(), d.getFullYear())}</div>
                <div className="day-sheet-relative">{names.relativeDays(diff)}</div>
              </div>
            </div>

            {items.length > 0 && (
              <ul className="day-sheet-list">
                {items.map((item, i) => (
                  <li key={i} className={item.type}>
                    <span className={`dot ${item.type}`} />
                    <div>
                      <div className="name">{localize(item.name, lang)}</div>
                      <div className="kinds">
                        {item.type === 'poya' ? t('legend.poya') : t('legend.holiday')}
                        {item.mercantile && ` · ${t('legend.mercantile')}`}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {nothing && <p className="day-sheet-empty">{t('day.noSpecial')}</p>}

            {events.length > 0 && (
              <>
                <h3 className="day-section-title">{t('day.events')}</h3>
                {events.map((ev) => (
                  <button key={ev.id} type="button" className="day-event" onClick={() => openEvent(ev.id)}>
                    <IonIcon icon={sparkles} />
                    <div>
                      {localize(ev.title, lang)}
                      {(ev.time || ev.venue) && (
                        <small>
                          {[ev.time && formatTime(ev.time), ev.venue && localize(ev.venue, lang)]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      )}
                    </div>
                  </button>
                ))}
              </>
            )}

            <h3 className="day-section-title">{t('notes.title')}</h3>
            {notes
              .filter((n) => n.id !== editing?.id)
              .map((note) => (
                <button key={note.id} type="button" className="day-note" onClick={() => startEdit(note)}>
                  <IonIcon icon={createOutline} />
                  <div>
                    {note.text}
                    {note.remindAt && (
                      <small>
                        <IonIcon icon={alarmOutline} /> {formatTime(note.remindAt)}
                      </small>
                    )}
                  </div>
                </button>
              ))}

            {editing ? (
              <NoteEditor
                note={editing}
                isNew={!notes.some((n) => n.id === editing.id)}
                onChange={setEditing}
                onSave={() => void save(editing)}
                onDelete={() => void remove(editing)}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <IonButton fill="clear" size="small" onClick={() => startEdit()}>
                <IonIcon slot="start" icon={addOutline} />
                {t('notes.add')}
              </IonButton>
            )}
          </div>
        )}
      </IonContent>
    </IonModal>
  );
}

interface EditorProps {
  note: Note;
  isNew: boolean;
  onChange: (note: Note) => void;
  onSave: () => void;
  onDelete: () => void;
  onCancel: () => void;
}

function NoteEditor({ note, isNew, onChange, onSave, onDelete, onCancel }: EditorProps) {
  const { t } = useTranslation();
  return (
    <div className="note-editor">
      <IonTextarea
        autoGrow
        autofocus
        maxlength={NOTE_MAX}
        placeholder={t('notes.placeholder')}
        value={note.text}
        aria-label={t('notes.title')}
        onIonInput={(e) => onChange({ ...note, text: e.detail.value ?? '' })}
      />
      <div className="note-editor-row">
        <IonIcon icon={alarmOutline} />
        <label>
          {t('notes.remindAt')}{' '}
          <input
            type="time"
            value={note.remindAt ?? ''}
            onChange={(e) => onChange({ ...note, remindAt: e.target.value || undefined })}
          />
        </label>
        {note.remindAt && (
          <IonButton fill="clear" size="small" onClick={() => onChange({ ...note, remindAt: undefined })}>
            {t('notes.noReminder')}
          </IonButton>
        )}
      </div>
      <div className="note-editor-actions">
        {!isNew && (
          <IonButton fill="clear" color="danger" onClick={onDelete}>
            {t('notes.delete')}
          </IonButton>
        )}
        <IonButton fill="clear" onClick={onCancel}>
          {t('notes.cancel')}
        </IonButton>
        <IonButton onClick={onSave} disabled={!note.text.trim()}>
          {t('notes.save')}
        </IonButton>
      </div>
    </div>
  );
}
