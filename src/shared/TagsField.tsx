import { IonIcon } from '@ionic/react';
import { addOutline, closeOutline } from 'ionicons/icons';
import { useState } from 'react';
import { t } from '@/shared/i18n';

/** Free tags with suggestions, shared by memories and tasks. */
export function TagsField(props: {
  value: string[];
  onChange(v: string[]): void;
  suggestions: string[];
}) {
  const [draft, setDraft] = useState('');
  const has = (name: string) => props.value.some((v) => v.toLowerCase() === name.toLowerCase());
  const add = (raw: string) => {
    const name = raw.trim().replace(/^#/, '').slice(0, 40);
    if (name && !has(name)) props.onChange([...props.value, name]);
    setDraft('');
  };
  const q = draft.trim().toLowerCase();
  const suggestions = props.suggestions
    .filter((s) => !has(s) && (!q || s.toLowerCase().includes(q)))
    .slice(0, 6);

  return (
    <section className="ap-group">
      <h3 className="ap-group__label">{t('form.tags')}</h3>
      <div className="ap-tags">
        {props.value.map((tag) => (
          <span key={tag} className="ap-chip ap-chip--static">
            {tag}
            <button
              type="button"
              className="ap-chip__remove"
              aria-label={t('form.tags.remove', { name: tag })}
              onClick={() => props.onChange(props.value.filter((x) => x !== tag))}
            >
              <IonIcon icon={closeOutline} aria-hidden />
            </button>
          </span>
        ))}
        <input
          className="ap-tags__input"
          value={draft}
          placeholder={t('form.tags.placeholder')}
          aria-label={t('form.tags.placeholder')}
          enterKeyHint="done"
          onChange={(e) => {
            const v = e.target.value;
            if (v.endsWith(',')) add(v.slice(0, -1));
            else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
            } else if (e.key === 'Backspace' && !draft && props.value.length) {
              props.onChange(props.value.slice(0, -1));
            }
          }}
          onBlur={() => draft && add(draft)}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="ap-chips ap-chips--wrap">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="ap-chip ap-chip--suggest"
              onClick={() => add(s)}
            >
              <IonIcon icon={addOutline} aria-hidden />
              {s}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
