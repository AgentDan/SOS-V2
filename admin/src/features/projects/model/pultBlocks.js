export const PULT_BLOCKS = [
  {
    code: 'CL-1',
    title: 'Entry',
    description: 'Это дверь. Всё от клиента входит только через неё: блок смотрит, что принесли, и отправляет в нужную комнату.',
    inCode: true,
    settings: '—',
    settingsLinks: [],
  },
  {
    code: 'AI-1',
    title: 'AI layer 1 (code)',
    description: 'Это словарик. Если фраза клиента есть в списке готовых слов, дорогой ИИ не нужен.',
    inCode: true,
    settings: 'вкладка Dialogue (синонимы ответов)',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue (синонимы ответов)' }],
  },
  {
    code: 'AI-2',
    title: 'AI layer 2',
    description: 'Это переводчик. Он переводит свободную фразу в один понятный системе вариант и говорит, насколько уверен.',
    inCode: false,
    settings: 'раздел AI',
    settingsLinks: [{ kind: 'section', hash: '#/ai', label: 'раздел AI' }],
  },
  {
    code: 'AI-3',
    title: 'AI layer 3 · Threshold',
    description: 'Это контролёр с тремя дверями: уверен — пропустить, сомневаюсь — переспросить, не понял — показать кнопки.',
    inCode: false,
    settings: 'раздел AI (пороги)',
    settingsLinks: [{ kind: 'section', hash: '#/ai', label: 'раздел AI (пороги)' }],
  },
  {
    code: 'DM-1',
    title: 'Receive · Understand',
    description: 'Это приёмщик: проверяет, что ответ относится к тому вопросу, который сейчас задан.',
    inCode: true,
    settings: '—',
    settingsLinks: [],
  },
  {
    code: 'DM-2',
    title: 'Remember',
    description: 'Это блокнот продавца: ответ клиента записывается как потребность, например «стол не уже 140 см».',
    inCode: true,
    settings: 'вкладка Dialogue',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }],
  },
  {
    code: 'NP-1',
    title: 'Needs Picture',
    description: 'Это подборщик на складе: после каждой записи заново смотрит, какие товары подходят.',
    inCode: false,
    settings: 'вкладка Catalog',
    settingsLinks: [{ kind: 'tab', tab: 'catalog', label: 'вкладка Catalog' }],
  },
  {
    code: 'DM-3',
    title: 'Decide',
    description: 'Это стрелочник: решает, куда ехать дальше — ставить на сцену, разбирать отказ или задать следующий вопрос.',
    inCode: false,
    settings: '—',
    settingsLinks: [],
  },
  {
    code: 'ST-1',
    title: 'Staging · What',
    description: 'Это бригадир: говорит, что именно сделать — поставить, убрать, заменить или передвинуть.',
    inCode: false,
    settings: 'вкладка Dialogue',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }],
  },
  {
    code: 'ST-2',
    title: 'Staging · Where',
    description: 'Это грузчик с рулеткой: проверяет, встанет ли вещь, и находит ей место.',
    inCode: false,
    settings: 'вкладки Catalog и Placement',
    settingsLinks: [
      { kind: 'tab', tab: 'catalog', label: 'вкладка Catalog' },
      { kind: 'tab', tab: 'placement', label: 'вкладка Placement' },
    ],
  },
  {
    code: 'DM-4',
    title: 'Conflict',
    description: 'Это дипломат: объясняет, почему не получилось, и предлагает выход.',
    inCode: false,
    settings: 'вкладка Dialogue',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }],
  },
  {
    code: 'SC-1',
    title: 'Scene',
    description: 'Это витрина: показывает клиенту комнату в том виде, какой она стала.',
    inCode: true,
    settings: 'вкладки Catalog и Placement',
    settingsLinks: [
      { kind: 'tab', tab: 'catalog', label: 'вкладка Catalog' },
      { kind: 'tab', tab: 'placement', label: 'вкладка Placement' },
    ],
  },
  {
    code: 'DM-5',
    title: 'Next step',
    description: 'Это очередь вопросов: выбирает ровно один следующий.',
    inCode: true,
    settings: 'вкладка Dialogue',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }],
  },
  {
    code: 'DM-6',
    title: 'Response',
    description: 'Это голос системы: превращает решение в слова на экране клиента.',
    inCode: true,
    settings: 'вкладка Dialogue',
    settingsLinks: [{ kind: 'tab', tab: 'dialogue', label: 'вкладка Dialogue' }],
  },
];

export const PULT_LINKS = [
  { id: 'CL-1A', from: 'CL-1', to: 'AI-1', what: 'набранная фраза' },
  { id: 'CL-1B', from: 'CL-1', to: 'DM-1', what: 'кнопка, ползунок или каталог' },
  { id: 'CL-1C', from: 'CL-1', to: 'ST-2', what: '«Сохранить» после перетаскивания' },
  { id: 'CL-1D', from: 'CL-1', to: 'ST-1', what: 'клиент нажал «Да»' },
  { id: 'CL-1E', from: 'CL-1', to: 'DM-5', what: 'чат только что открыт' },
  { id: 'AI-1A', from: 'AI-1', to: 'AI-2', what: 'синоним не нашёлся' },
  { id: 'AI-1B', from: 'AI-1', to: 'DM-1', what: 'слово совпало с синонимом или это число' },
  { id: 'AI-2A', from: 'AI-2', to: 'AI-3', what: 'ИИ ответил' },
  { id: 'AI-2B', from: 'AI-2', to: 'DM-6', what: 'ИИ молчит 5 с' },
  { id: 'AI-3A', from: 'AI-3', to: 'DM-1', what: 'ответ, уверенность от 0.8' },
  { id: 'AI-3B', from: 'AI-3', to: 'ST-1', what: 'команда, уверенность от 0.8' },
  { id: 'AI-3C', from: 'AI-3', to: 'DM-6', what: 'уверенность 0.5–0.8: переспросить' },
  { id: 'AI-3D', from: 'AI-3', to: 'DM-6', what: 'уверенность ниже 0.5: кнопки' },
  { id: 'AI-3E', from: 'AI-3', to: 'DM-6', what: 'клиент сам задал вопрос' },
  { id: 'DM-1A', from: 'DM-1', to: 'DM-2', what: 'ответ понят' },
  { id: 'DM-1B', from: 'DM-1', to: 'DM-6', what: '«Нет» на переспрос' },
  { id: 'DM-1C', from: 'DM-1', to: 'DM-6', what: 'ответ на старый вопрос' },
  { id: 'DM-2', from: 'DM-2', to: 'NP-1', what: 'потребность записана' },
  { id: 'NP-1', from: 'NP-1', to: 'DM-3', what: 'подбор готов' },
  { id: 'DM-3A', from: 'DM-3', to: 'ST-1', what: 'есть команда' },
  { id: 'DM-3B', from: 'DM-3', to: 'DM-5', what: 'команд нет' },
  { id: 'DM-3C', from: 'DM-3', to: 'DM-4', what: 'конфликт' },
  { id: 'ST-1A', from: 'ST-1', to: 'ST-2', what: 'команду можно выполнять' },
  { id: 'ST-1B', from: 'ST-1', to: 'DM-6', what: 'есть зависимые вещи: сначала спросить' },
  { id: 'ST-1C', from: 'ST-1', to: 'DM-6', what: 'предмета нет: «Этого предмета нет»' },
  { id: 'ST-2F', from: 'ST-2', to: 'DM-2', what: 'предмет убрали: потребность «отклонено»' },
  { id: 'ST-2A', from: 'ST-2', to: 'SC-1', what: 'можно: показать на сцене' },
  { id: 'ST-2B', from: 'ST-2', to: 'DM-5', what: 'можно: идти дальше по анкете' },
  { id: 'ST-2C', from: 'ST-2', to: 'DM-4', what: 'отказ: Support, Fit, Limit, Collision' },
  { id: 'ST-2D', from: 'ST-2', to: 'DM-6', what: 'сцена не прошла проверку' },
  { id: 'ST-2E', from: 'ST-2', to: 'DM-6', what: 'заступ в зону или нет места у стены' },
  { id: 'DM-4', from: 'DM-4', to: 'DM-5', what: 'отказ объяснён' },
  { id: 'SC-1', from: 'SC-1', to: 'клиент', what: 'сцена уходит клиенту' },
  { id: 'DM-5', from: 'DM-5', to: 'DM-6', what: 'выбран один вопрос' },
  { id: 'DM-6', from: 'DM-6', to: 'клиент', what: 'вопрос или фраза на экране' },
];

const BLOCK_BY_CODE = new Map(PULT_BLOCKS.map((block) => [block.code, block]));

export function pultBlockByCode(code) {
  return BLOCK_BY_CODE.get(code) || null;
}

export function isPultBlockCode(code) {
  return BLOCK_BY_CODE.has(code);
}

export function linksForBlock(code) {
  return {
    incoming: PULT_LINKS.filter((link) => link.to === code),
    outgoing: PULT_LINKS.filter((link) => link.from === code),
  };
}
