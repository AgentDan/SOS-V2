import { asTexts, LANG_BADGES, LANGS, setLangValue } from '../lang.js';
import { controlClassName } from './TextInput.jsx';

function langErrors(errors, lang) {
  if (!errors) return '';
  if (typeof errors === 'string') return lang === 'ru' ? errors : '';
  return errors[lang] || '';
}

export function LangField({
  id,
  label,
  value,
  onChange,
  required = false,
  multiline = false,
  maxLength,
  errors,
  disabled = false,
}) {
  const texts = asTexts(value);
  const title = required ? `${label} *` : label;

  return (
    <div className="flex flex-col gap-1.5 text-ui font-medium">
      {label ? <span>{title}</span> : null}
      {LANGS.map((lang) => {
        const fieldId = `${id}-${lang}`;
        const error = langErrors(errors, lang);
        const shared = {
          id: fieldId,
          value: texts[lang],
          maxLength,
          disabled,
          'aria-invalid': error ? 'true' : undefined,
          onChange: (event) => onChange(setLangValue(texts, lang, event.target.value)),
        };
        return (
          <div key={lang} className="flex flex-col gap-1">
            <div className="flex items-start gap-2">
              <span className="mt-2 w-7 shrink-0 text-cap font-semibold text-muted">{LANG_BADGES[lang]}</span>
              {multiline ? (
                <textarea
                  {...shared}
                  rows={2}
                  className={`${controlClassName({ invalid: Boolean(error) })} h-auto min-h-16 w-full py-2`}
                />
              ) : (
                <input
                  {...shared}
                  className={`${controlClassName({ invalid: Boolean(error) })} w-full`}
                />
              )}
            </div>
            {error ? (
              <p className="m-0 pl-9 text-ui text-danger" role="alert">{error}</p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
