import { sections, sectionById } from './sections.js';

export async function loadSection(id) {
  const section = sectionById(id);
  if (!section) return null;
  const feature = await section.load();
  const page = await feature.loadPage();
  return { section, feature, page };
}

export async function loadLogin() {
  const feature = await import('../features/login/index.js');
  const page = await feature.loadPage();
  return { feature, page };
}

export async function loadDenied() {
  const feature = await import('../features/_legacy/index.js');
  const page = await feature.loadPage();
  return { ...feature, page, DeniedPage: page.DeniedPage };
}

export async function loadSectionIcons() {
  const icons = {};
  await Promise.all(
    sections.map(async (section) => {
      const feature = await section.load();
      icons[section.id] = feature.icon || '';
    }),
  );
  return icons;
}

export function breadcrumbFor(section) {
  if (!section) return '';
  if (section.group) return `${section.group} / ${section.title}`;
  return section.title;
}
