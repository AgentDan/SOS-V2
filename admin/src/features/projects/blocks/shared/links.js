export const HUB_LINKS = [
  { id: 'CL-1A', from: 'CL-1', to: 'AI-1', what: 'набранная фраза', caption: 'набрал фразу', ready: true, main: true },
  { id: 'CL-1B', from: 'CL-1', to: 'DM-1', what: 'кнопка, ползунок или каталог', caption: 'нажал кнопку', ready: true, main: true },
  { id: 'CL-1C', from: 'CL-1', to: 'ST-2', what: '«Сохранить» после перетаскивания', caption: 'передвинул сам', ready: false },
  { id: 'CL-1D', from: 'CL-1', to: 'ST-1', what: 'клиент нажал «Да»', caption: 'нажал «Да»', ready: false },
  { id: 'CL-1E', from: 'CL-1', to: 'DM-5', what: 'чат только что открыт', caption: 'открыл чат', ready: false },
  { id: 'AI-1A', from: 'AI-1', to: 'AI-2', what: 'синоним не нашёлся', caption: 'слово не найдено', ready: false, main: true },
  { id: 'AI-1B', from: 'AI-1', to: 'DM-1', what: 'слово совпало с синонимом или это число', caption: 'слово найдено', ready: true, main: true },
  { id: 'AI-2A', from: 'AI-2', to: 'AI-3', what: 'ИИ ответил', caption: 'ответ ИИ', ready: false, main: true },
  { id: 'AI-2B', from: 'AI-2', to: 'DM-6', what: 'ИИ молчит 5 с', caption: 'ИИ молчит', ready: false },
  { id: 'AI-3A', from: 'AI-3', to: 'DM-1', what: 'ответ, уверенность от 0.8', caption: 'уверенный ответ', ready: false, main: true },
  { id: 'AI-3B', from: 'AI-3', to: 'ST-1', what: 'команда, уверенность от 0.8', caption: 'уверенная команда', ready: false },
  { id: 'AI-3C', from: 'AI-3', to: 'DM-6', what: 'уверенность 0.5–0.8: переспросить', caption: 'переспросить', ready: false },
  { id: 'AI-3D', from: 'AI-3', to: 'DM-6', what: 'уверенность ниже 0.5: кнопки', caption: 'переспросить', ready: false },
  { id: 'AI-3E', from: 'AI-3', to: 'DM-6', what: 'клиент сам задал вопрос', caption: 'переспросить', ready: false },
  { id: 'DM-1A', from: 'DM-1', to: 'DM-2', what: 'ответ понят', caption: 'записать ответ', ready: true, main: true },
  { id: 'DM-1B', from: 'DM-1', to: 'DM-6', what: '«Нет» на переспрос', caption: 'переспросить', ready: false },
  { id: 'DM-1C', from: 'DM-1', to: 'DM-6', what: 'ответ на старый вопрос', caption: 'переспросить', ready: false },
  { id: 'DM-2', from: 'DM-2', to: 'NP-1', what: 'потребность записана', caption: 'потребность', ready: false, main: true },
  { id: 'NP-1', from: 'NP-1', to: 'DM-3', what: 'подбор готов', caption: 'подбор', ready: false, main: true },
  { id: 'DM-3A', from: 'DM-3', to: 'ST-1', what: 'есть команда', caption: 'есть команда', ready: false, main: true },
  { id: 'DM-3B', from: 'DM-3', to: 'DM-5', what: 'команд нет', caption: 'команд нет', ready: false, main: true },
  { id: 'DM-3C', from: 'DM-3', to: 'DM-4', what: 'конфликт', caption: 'конфликт', ready: false },
  { id: 'ST-1A', from: 'ST-1', to: 'ST-2', what: 'команду можно выполнять', caption: 'выполнить', ready: false, main: true },
  { id: 'ST-1B', from: 'ST-1', to: 'DM-6', what: 'есть зависимые вещи: сначала спросить', caption: 'уточнить', ready: false },
  { id: 'ST-1C', from: 'ST-1', to: 'DM-6', what: 'предмета нет: «Этого предмета нет»', caption: 'уточнить', ready: false },
  { id: 'ST-2F', from: 'ST-2', to: 'DM-2', what: 'предмет убрали: потребность «отклонено»', caption: 'убрали предмет', ready: false },
  { id: 'ST-2A', from: 'ST-2', to: 'SC-1', what: 'можно: показать на сцене', caption: 'показать', ready: false, main: true },
  { id: 'ST-2B', from: 'ST-2', to: 'DM-5', what: 'можно: идти дальше по анкете', caption: 'идти дальше', ready: false },
  { id: 'ST-2C', from: 'ST-2', to: 'DM-4', what: 'отказ: Support, Fit, Limit, Collision', caption: 'отказ', ready: false, main: true },
  { id: 'ST-2D', from: 'ST-2', to: 'DM-6', what: 'сцена не прошла проверку', caption: 'проблема с местом', ready: false },
  { id: 'ST-2E', from: 'ST-2', to: 'DM-6', what: 'заступ в зону или нет места у стены', caption: 'проблема с местом', ready: false },
  { id: 'DM-4', from: 'DM-4', to: 'DM-5', what: 'отказ объяснён', caption: 'отказ объяснён', ready: false, main: true },
  { id: 'SC-1', from: 'SC-1', to: 'клиент', what: 'сцена уходит клиенту', caption: 'сцена', ready: true, main: true },
  { id: 'DM-5', from: 'DM-5', to: 'DM-6', what: 'выбран один вопрос', caption: 'выбран вопрос', ready: true, main: true },
  { id: 'DM-6', from: 'DM-6', to: 'клиент', what: 'вопрос или фраза на экране', caption: 'на экран', ready: true, main: true },
];

export const CLIENT_IN_LINK = {
  id: 'CLIENT-IN',
  from: 'клиент',
  to: 'CL-1',
  what: 'вход от клиента',
  caption: 'сообщение',
  ready: true,
};

export function mainHubLinks(links = HUB_LINKS) {
  return (Array.isArray(links) ? links : []).filter((link) => link.main === true);
}

export function linksForBlock(code) {
  return {
    incoming: HUB_LINKS.filter((link) => link.to === code),
    outgoing: HUB_LINKS.filter((link) => link.from === code),
  };
}
