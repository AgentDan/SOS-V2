const NEED_KEYS = [
  { key: 'desk.width', label: 'Ширина стола', unit: 'см', valueType: 'number', catalogField: '' },
  { key: 'desk.height', label: 'Высота стола', unit: 'см', valueType: 'number', catalogField: '' },
  { key: 'desk.standing', label: 'Работать стоя', unit: '', valueType: 'boolean', catalogField: '' },
  { key: 'desk.growing', label: 'Стол на вырост', unit: '', valueType: 'boolean', catalogField: '' },
  { key: 'desk.custom', label: 'Под заказ', unit: '', valueType: 'boolean', catalogField: '' },
  { key: 'monitor', label: 'Монитор', unit: '', valueType: 'boolean', catalogField: '' },
  { key: 'monitor.color', label: 'Точность цвета', unit: '', valueType: 'boolean', catalogField: '' },
  { key: 'monitor.arm', label: 'Кронштейны', unit: 'шт', valueType: 'number', catalogField: '' },
  { key: 'shelf', label: 'Полка', unit: '', valueType: 'boolean', catalogField: '' },
  {
    key: 'priority',
    label: 'Что важнее',
    unit: '',
    valueType: 'choice',
    catalogField: '',
    options: ['спина', 'порядок', 'цена', 'вид'],
  },
  { key: 'budget', label: 'Бюджет', unit: '€', valueType: 'number', catalogField: '' },
];

function copyKey(item) {
  const next = {
    key: item.key,
    label: item.label,
    unit: item.unit,
    valueType: item.valueType,
    catalogField: item.catalogField,
  };
  if (Array.isArray(item.options)) next.options = [...item.options];
  return next;
}

export function listNeedKeys() {
  return NEED_KEYS.map(copyKey);
}

export function needKeyById(key) {
  const found = NEED_KEYS.find((item) => item.key === key);
  return found ? copyKey(found) : null;
}
