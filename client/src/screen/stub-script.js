// Sample data, replaced by the server later
export default [
  {
    id: 'q-buttons',
    form: 'buttons',
    text: 'Для кого подбираем пространство?',
    options: [
      { id: 'self', label: 'Для себя' },
      { id: 'family', label: 'Для семьи' },
      { id: 'office', label: 'Для офиса' },
    ],
  },
  {
    id: 'q-slider',
    form: 'slider',
    text: 'Какая площадь помещения, м²?',
    slider: { min: 8, max: 80, step: 1, def: 24, unit: 'м²' },
  },
  {
    id: 'q-catalog',
    form: 'catalog',
    text: 'Какой стол ближе к вашей задаче?',
    options: [
      { id: 'desk-oak', label: 'Дубовый стол', sub: '120 × 70 см' },
      { id: 'desk-white', label: 'Белый стол', sub: '140 × 80 см' },
      { id: 'desk-compact', label: 'Компактный стол', sub: '90 × 60 см' },
    ],
  },
  {
    id: 'q-compare',
    form: 'compare',
    text: 'Какой вариант вам ближе?',
    options: [
      { id: 'chair-soft', label: 'Мягкое кресло', sub: 'Для отдыха' },
      { id: 'chair-work', label: 'Рабочее кресло', sub: 'Для работы' },
    ],
  },
  {
    id: 'q-styles',
    form: 'styles',
    text: 'Какой стиль вам ближе?',
    options: [
      { id: 'style-light', label: 'Светлый' },
      { id: 'style-calm', label: 'Спокойный' },
      { id: 'style-strict', label: 'Строгий' },
    ],
  },
  {
    id: 'q-chips',
    form: 'chips',
    text: 'Что должно быть в комнате?',
    options: [
      { id: 'chip-table', label: 'Стол' },
      { id: 'chip-storage', label: 'Хранение' },
      { id: 'chip-light', label: 'Свет' },
      { id: 'chip-plant', label: 'Растение' },
    ],
  },
  {
    id: 'q-scale',
    form: 'scale',
    text: 'Насколько важна тишина?',
    options: [
      { id: '1', label: 'Совсем не важна' },
      { id: '2', label: '2' },
      { id: '3', label: '3' },
      { id: '4', label: '4' },
      { id: '5', label: 'Очень важна' },
    ],
  },
  {
    id: 'q-rank',
    form: 'rank',
    text: 'Расставьте по важности: нажмите пункт, чтобы поднять его выше.',
    options: [
      { id: 'rank-comfort', label: 'Комфорт' },
      { id: 'rank-price', label: 'Цена' },
      { id: 'rank-look', label: 'Внешний вид' },
    ],
  },
  {
    id: 'q-show',
    form: 'show',
    text: 'Проверьте, всё ли верно.',
    summary: [
      { text: 'Пространство для себя' },
      { text: 'Нужны стол и хранение' },
      { text: 'Важны комфорт и тишина' },
    ],
  },
];
