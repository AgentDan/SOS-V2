import { asTexts, LANGS, LANG_BADGES, pick } from '../../../shared/lang.js';
import { formatNeedLine } from '../blocks/index.js';

export const EMPTY_MARK = '—';
export const NO_TRANSLATION = 'нет перевода';
export const EMPTY_SECTION = 'Записей нет';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HIDDEN_KEYS = new Set([
  'password',
  'passwordHash',
  'hash',
  'token',
  'session',
  'sessions',
  'secret',
  'key',
  'fileHash',
  'fileKey',
  'nameKey',
  'storageKey',
  's3Key',
  'accessKey',
  'secretKey',
  'accessKeyId',
  'secretAccessKey',
]);

const HIDDEN_KEY_PATTERN = /password|passwd|hash|token|session|secret|filehash|filekey|storagekey|accesskey/i;

const LANG_KEYS = new Set(['name', 'text', 'hint', 'why', 'label', 'synonyms']);

const FIELD_LABELS = {
  id: 'Id',
  projectId: 'Project',
  sku: 'SKU',
  name: 'Name',
  typeId: 'Type',
  type: 'Type',
  priceEur: 'Price',
  priceCents: 'Price',
  modelId: 'Model',
  model: 'Model',
  useZoneDepthMm: 'Use zone depth, mm',
  createdBy: 'Created by',
  createdAt: 'Created',
  updatedAt: 'Updated',
  lastLoginAt: 'Last login',
  productCount: 'Products',
  bytes: 'File size',
  sizeMm: 'Size, mm',
  originalFileName: 'File',
  uploadedBy: 'Uploaded by',
  isDefault: 'Default file',
  lighting: 'Lighting',
  surroundings: 'Surroundings',
  text: 'Text',
  hint: 'Hint',
  why: 'Why we ask',
  phase: 'Phase',
  importance: 'Importance',
  answerForm: 'Answer form',
  freeText: 'Free text',
  helpButton: 'Help button',
  answers: 'Answers',
  rejectNext: 'Reject next',
  label: 'Label',
  synonyms: 'Synonyms',
  does: 'Does',
  productId: 'Product',
  next: 'Next',
  needs: 'Потребности',
  login: 'Login',
  role: 'Role',
  status: 'Status',
  active: 'Active',
  test: 'Test client',
  questionId: 'Question',
  questionText: 'Question text',
  answerId: 'Answer',
  answerLabel: 'Answer label',
  at: 'Answered',
  total: 'Total',
  finished: 'Finished',
  restarted: 'Restarted',
  abandoned: 'Abandoned',
  current: 'Current question',
  answeredCount: 'Answered',
  startedAt: 'Started',
  projectName: 'Project name',
  ambient: 'Ambient',
  sun: 'Sun',
  extras: 'Extra lights',
  color: 'Color',
  intensity: 'Intensity',
  position: 'Position',
  target: 'Target',
  castShadow: 'Cast shadow',
  background: 'Background',
  exposure: 'Exposure',
  environmentIntensity: 'Environment intensity',
  angle: 'Angle',
};

const ID_LOOKUPS = {
  typeId: 'types',
  modelId: 'models',
  productId: 'products',
  questionId: 'questions',
  next: 'questions',
  rejectNext: 'questions',
};

export const DATA_GROUPS = [
  { id: 'goods', label: 'Goods', hint: 'Товары, типы и 3D-модели' },
  { id: 'dialogue', label: 'Dialogue', hint: 'Вопросы анкеты и варианты ответов' },
  { id: 'scene', label: 'Scene', hint: 'Файл комнаты, размеры, свет и окружение' },
  { id: 'clients', label: 'Clients', hint: 'Клиенты этого проекта и их текущие ответы' },
  { id: 'history', label: 'History', hint: 'Разговоры журнала и ходы Hub' },
];

export const DATA_SECTIONS = [
  {
    id: 'types',
    group: 'goods',
    label: 'Types',
    hint: 'Типы товаров каталога',
    openTab: 'catalog',
    openSection: 'types',
    hasCount: true,
  },
  {
    id: 'products',
    group: 'goods',
    label: 'Products',
    hint: 'Товары каталога',
    openTab: 'catalog',
    openSection: 'products',
    hasCount: true,
  },
  {
    id: 'models',
    group: 'goods',
    label: '3D models',
    hint: 'Загруженные 3D-модели',
    openTab: 'catalog',
    openSection: 'products',
    hasCount: true,
  },
  {
    id: 'questions',
    group: 'dialogue',
    label: 'Questions',
    hint: 'Вопросы вместе с вариантами ответов',
    openTab: 'dialogue',
    hasCount: true,
  },
  {
    id: 'environment',
    group: 'scene',
    label: 'Environment',
    hint: 'Файл, размеры, свет и окружение',
    openTab: 'placement',
    hasCount: true,
  },
  {
    id: 'clients',
    group: 'clients',
    label: 'Clients',
    hint: 'Клиенты с ролью client в этом проекте',
    openTab: null,
    hasCount: true,
  },
  {
    id: 'answers',
    group: 'clients',
    label: 'Current answers',
    hint: 'Ответы выбранного клиента',
    openTab: null,
    hasCount: true,
  },
  {
    id: 'conversations',
    group: 'history',
    label: 'Conversations',
    hint: 'Только количество разговоров из журнала',
    openTab: 'journal',
    hasCount: true,
    countOnly: true,
  },
  {
    id: 'turns',
    group: 'history',
    label: 'Turns',
    hint: 'Ходы открываются во вкладке Hub',
    openTab: 'hub',
    hasCount: false,
  },
];

export function dataSectionById(id) {
  return DATA_SECTIONS.find((section) => section.id === id) || DATA_SECTIONS[0];
}

export function isHiddenField(key) {
  const name = String(key || '');
  if (!name) return false;
  if (HIDDEN_KEYS.has(name)) return true;
  return HIDDEN_KEY_PATTERN.test(name);
}

export function fieldLabel(key) {
  return FIELD_LABELS[key] || String(key || '');
}

export function emptyText(value) {
  if (value == null) return EMPTY_MARK;
  if (typeof value === 'string' && !value.trim()) return EMPTY_MARK;
  return String(value);
}

export function formatDataDate(iso) {
  if (iso == null || iso === '') return EMPTY_MARK;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return EMPTY_MARK;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes}`;
}

export function priceFromCents(cents) {
  const number = Number(cents);
  if (!Number.isFinite(number)) return null;
  return number / 100;
}

export function formatDataPrice(record) {
  if (record && record.priceEur != null && record.priceEur !== '') {
    const euros = Number(record.priceEur);
    if (Number.isFinite(euros)) return String(euros);
  }
  if (record && record.priceCents != null && record.priceCents !== '') {
    const euros = priceFromCents(record.priceCents);
    if (euros != null) return String(euros);
  }
  return EMPTY_MARK;
}

export function formatFileBytes(bytes) {
  const number = Number(bytes);
  if (!Number.isFinite(number)) return EMPTY_MARK;
  if (number < 1024) return `${number} B`;
  if (number < 1024 * 1024) return `${(number / 1024).toFixed(1)} KB`;
  return `${(number / (1024 * 1024)).toFixed(1)} MB`;
}

export function isLangMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  if (!keys.length) return false;
  return keys.every((key) => LANGS.includes(key));
}

export function langRows(value) {
  const map = asTexts(value);
  return LANGS.map((lang) => {
    const text = map[lang].trim();
    return {
      lang,
      badge: LANG_BADGES[lang] || lang.toUpperCase(),
      text: text || NO_TRANSLATION,
      missing: !text,
    };
  });
}

export function displayTitle(sectionId, record) {
  if (!record) return EMPTY_MARK;
  if (sectionId === 'types') return emptyText(record.name);
  if (sectionId === 'products') {
    const name = pick(record.name, 'ru');
    return name || emptyText(record.sku);
  }
  if (sectionId === 'models') return emptyText(record.name);
  if (sectionId === 'questions') {
    const text = pick(record.text, 'ru');
    return text || emptyText(record.id);
  }
  if (sectionId === 'environment') {
    return record.originalFileName ? String(record.originalFileName) : 'Environment';
  }
  if (sectionId === 'clients') return emptyText(record.login);
  if (sectionId === 'answers') {
    return record.questionText ? String(record.questionText) : emptyText(record.questionId);
  }
  if (sectionId === 'conversations') return 'Conversations';
  return emptyText(record.name || record.login || record.id);
}

export function recordSearchText(sectionId, record) {
  const title = displayTitle(sectionId, record);
  const extra = [
    record?.id,
    record?.sku,
    record?.login,
    record?.questionId,
    pick(record?.name, 'ru'),
    pick(record?.text, 'ru'),
    ...LANGS.flatMap((lang) => [record?.name?.[lang], record?.text?.[lang]]),
  ];
  return [title, ...extra].filter(Boolean).join(' ').toLowerCase();
}

export function filterDataRecords(records, query, sectionId) {
  const list = Array.isArray(records) ? records : [];
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return list;
  return list.filter((record) => recordSearchText(sectionId, record).includes(needle));
}

export function projectDataClients(users, projectId) {
  return (Array.isArray(users) ? users : []).filter((user) => {
    const role = user?.role || user?.type;
    return role === 'client' && user.projectId === projectId;
  });
}

export function lookupName(kind, id, lookups = {}) {
  if (id == null || id === '' || id === 'END') return '';
  const list = Array.isArray(lookups[kind]) ? lookups[kind] : [];
  const found = list.find((item) => item?.id === id);
  if (!found) return '';
  if (kind === 'products') return pick(found.name, 'ru') || found.sku || '';
  if (kind === 'questions') return pick(found.text, 'ru') || found.id || '';
  return found.name || found.login || '';
}

export function recordsForSection(sectionId, payload, { projectId, clientId } = {}) {
  if (sectionId === 'types') return Array.isArray(payload?.types) ? payload.types : [];
  if (sectionId === 'products') return Array.isArray(payload?.products) ? payload.products : [];
  if (sectionId === 'models') return Array.isArray(payload?.models) ? payload.models : [];
  if (sectionId === 'questions') return Array.isArray(payload?.questions) ? payload.questions : [];
  if (sectionId === 'environment') {
    const environment = payload?.environment || payload;
    if (!environment || typeof environment !== 'object' || Array.isArray(environment)) return [];
    if (!Object.keys(environment).length) return [];
    return [{ id: 'environment', ...environment }];
  }
  if (sectionId === 'clients') return projectDataClients(payload?.users || payload, projectId);
  if (sectionId === 'answers') {
    if (!clientId) return [];
    const steps = Array.isArray(payload?.steps) ? payload.steps : [];
    return steps.map((step, index) => ({
      id: `${step.questionId || 'answer'}-${index}`,
      ...step,
    }));
  }
  if (sectionId === 'conversations') {
    if (!payload || typeof payload !== 'object') return [];
    return [{ id: 'summary', ...payload }];
  }
  return [];
}

export function countForSection(sectionId, payload, options = {}) {
  const section = dataSectionById(sectionId);
  if (!section.hasCount) return null;
  if (sectionId === 'conversations') {
    const total = Number(payload?.total);
    return Number.isFinite(total) ? total : 0;
  }
  if (sectionId === 'answers' && !options.clientId) return null;
  return recordsForSection(sectionId, payload, options).length;
}

function isDateKey(key) {
  return /(?:At|Date)$/.test(key) || key === 'at';
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function formatScalar(key, value) {
  if (value == null || value === '') return EMPTY_MARK;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (isDateKey(key)) return formatDataDate(value);
  if (key === 'bytes') return formatFileBytes(value);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return emptyText(value);
}

function shouldShowLangs(key, value) {
  if (isLangMap(value)) return true;
  return LANG_KEYS.has(key) && key !== 'name' && (typeof value === 'string' || value == null);
}

function walkValue(fields, key, value, lookups, path) {
  if (isHiddenField(key) || key === 'priceEur' || key === 'priceCents') return;
  const label = path ? `${path} · ${fieldLabel(key)}` : fieldLabel(key);

  if (shouldShowLangs(key, value)) {
    fields.push({ key: label, label, kind: 'langs', langs: langRows(value) });
    return;
  }

  const lookupKind = ID_LOOKUPS[key];
  if (lookupKind && (typeof value === 'string' || value == null || value === '')) {
    if (value === 'END') {
      fields.push({ key: label, label, kind: 'text', value: 'END' });
      return;
    }
    const name = lookupName(lookupKind, value, lookups);
    fields.push({
      key: label,
      label,
      kind: 'ref',
      value: name || (value ? String(value) : EMPTY_MARK),
      id: value || '',
    });
    return;
  }

  if (Array.isArray(value)) {
    if (!value.length) {
      fields.push({ key: label, label, kind: 'text', value: EMPTY_MARK });
      return;
    }
    value.forEach((item, index) => {
      const itemPath = `${label} ${item?.id || index + 1}`;
      if (isPlainObject(item) || isLangMap(item)) walkRecord(fields, item, lookups, itemPath);
      else {
        fields.push({
          key: itemPath,
          label: itemPath,
          kind: 'text',
          value: formatScalar(key, item),
        });
      }
    });
    return;
  }

  if (isPlainObject(value)) {
    if ((key === 'type' || key === 'model') && value.id) {
      const kind = key === 'type' ? 'types' : 'models';
      const name = value.name || lookupName(kind, value.id, lookups);
      fields.push({
        key: label,
        label,
        kind: 'ref',
        value: name || EMPTY_MARK,
        id: value.id,
      });
      if (key === 'model') {
        const rest = { ...value };
        delete rest.id;
        delete rest.name;
        walkRecord(fields, rest, lookups, label);
      }
      return;
    }
    if (key === 'sizeMm' || key === 'position' || key === 'target') {
      const parts = ['x', 'y', 'z'].map((axis) => (
        value[axis] == null || value[axis] === '' ? EMPTY_MARK : String(value[axis])
      ));
      fields.push({
        key: label,
        label,
        kind: 'text',
        value: parts.every((part) => part === EMPTY_MARK) ? EMPTY_MARK : parts.join(' × '),
      });
      return;
    }
    if (key === 'current' && (value.id || value.text)) {
      const name = value.text || lookupName('questions', value.id, lookups);
      fields.push({
        key: label,
        label,
        kind: 'ref',
        value: name || EMPTY_MARK,
        id: value.id || '',
      });
      return;
    }
    walkRecord(fields, value, lookups, label);
    return;
  }

  fields.push({ key: label, label, kind: 'text', value: formatScalar(key, value) });
}

function walkRecord(fields, record, lookups, path) {
  if (!isPlainObject(record)) return;
  for (const key of Object.keys(record)) {
    if (record[key] === undefined) continue;
    walkValue(fields, key, record[key], lookups, path);
  }
}

export function recordFields(sectionId, record, lookups = {}) {
  if (!record) return [];
  const fields = [];
  if (sectionId === 'products' || Object.hasOwn(record, 'priceEur') || Object.hasOwn(record, 'priceCents')) {
    fields.push({ key: 'Price', label: 'Price', kind: 'text', value: formatDataPrice(record) });
  }

  const source = { ...record };
  const needLines = [];
  if (sectionId === 'questions' && Array.isArray(source.answers)) {
    source.answers = source.answers.map((answer) => {
      if (!answer || typeof answer !== 'object') return answer;
      const copy = { ...answer };
      const needs = Array.isArray(copy.needs) ? copy.needs : [];
      delete copy.needs;
      needs.forEach((need, index) => {
        needLines.push({
          answerId: copy.id || '',
          index,
          line: formatNeedLine(need, lookups.needKeys),
        });
      });
      return copy;
    });
  }
  if (sectionId === 'environment') delete source.id;
  if (sectionId === 'conversations') {
    delete source.stoppedAt;
    delete source.notUnderstood;
    delete source.answers;
  }
  if (sectionId === 'products') {
    delete source.type;
    if (source.model && typeof source.model === 'object') {
      source.model = { ...source.model };
      delete source.model.id;
      delete source.model.name;
    } else if (source.model == null) {
      delete source.model;
    }
  }

  walkRecord(fields, source, lookups, '');
  needLines.forEach((item) => {
    const label = item.answerId
      ? `Answers ${item.answerId} · Потребности`
      : `Answers ${item.index + 1} · Потребности`;
    fields.push({
      key: `${label} ${item.index + 1}`,
      label,
      kind: 'text',
      value: item.line || EMPTY_MARK,
    });
  });
  return fields;
}

export function openTarget(sectionId) {
  const section = dataSectionById(sectionId);
  if (!section.openTab) return null;
  return { tab: section.openTab, section: section.openSection || null };
}
