export const SAMPLE_HOME = {
  explanation: 'A snapshot of the shop catalog and the items that still need attention.',
  unpublishedCount: 3,
  tiles: [
    { label: 'Products', value: 42 },
    { label: 'Product types', value: 9 },
    { label: 'Questionnaire questions', value: 18 },
    { label: 'Kits', value: 6 },
  ],
  awaitingPublication: [
    { title: 'Oak writing desk', meta: 'Product · draft' },
    { title: 'Linen task chair', meta: 'Product · draft' },
    { title: 'Focus starter kit', meta: 'Kit · draft' },
  ],
  dataGaps: [
    { title: 'Walnut side chair', meta: 'Missing photo' },
    { title: 'Arc desk lamp', meta: 'Missing dimensions' },
    { title: 'Meeting kit', meta: 'Missing product type' },
  ],
};
