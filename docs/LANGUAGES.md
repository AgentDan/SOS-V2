# Languages

Client-facing texts are stored in three languages: `ru` (primary), `en`, and `sr` (Serbian, Latin script). All three are required when an admin saves a card.

## Three-language fields

- Question: `text`, `hint`, `why`
- Answer: `label`, `synonyms` (comma-separated in each language)
- Product: `name`

A missing translation falls back to Russian, then to the first filled language.

## Single-language fields

SKU, type names, question codes, prices, phases and other admin-only values stay as one English field.

## Old records

A plain string in the database or in a version 1 or 2 project file is treated as Russian. English and Serbian stay empty until an admin fills them or uses Translate.

## Auto-translate

`POST /api/admin/translate` sends Russian texts to OpenAI and returns English and Serbian. Nothing is saved until the admin presses Save. The button fills only empty EN and SR fields. The AI enabled switch does not affect translation. A model must be set on the AI tab, and `OPENAI_API_KEY` must be present on the server.

## Client language

The client stores the UI language in `localStorage` under `sos.lang`. Dialog requests send `?lang=ru|en|sr`. A missing or unknown value is treated as `ru`. Changing the language reloads the current dialog turn; progress is kept.
