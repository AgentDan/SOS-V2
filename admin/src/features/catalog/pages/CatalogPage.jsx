import { useState } from 'react';
import { CatalogView } from '../CatalogView.jsx';
import { ensureCatalogTab } from '../ensureTab.js';

export function CatalogPage() {
  const [search] = useState(() => ensureCatalogTab());
  return <CatalogView search={search} />;
}
