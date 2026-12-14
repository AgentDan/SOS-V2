import {
  CATALOG_TABS,
  SAMPLE_PRODUCTS,
  catalogAddress,
  catalogChips,
  catalogTabFromSearch,
  catalogTypeFromSearch,
  productsForType,
} from './model.js';

function formatPrice(value) {
  return `€ ${value}`;
}

function ModelCell({ product }) {
  if (!product.hasModel) return <span className="text-danger">No</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-ok">
      <span className="size-2 rounded-full bg-ok" aria-hidden="true" />
      Yes
    </span>
  );
}

export function CatalogView({ search = '' }) {
  const tab = catalogTabFromSearch(search);
  const type = tab === 'products' ? catalogTypeFromSearch(search) : 'all';
  const products = productsForType(type);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-display text-[32px] font-bold tracking-tight">Catalog</h1>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white">
          + Add product
        </button>
      </div>
      <div className="mb-4 flex flex-wrap gap-4 border-b border-line" role="navigation" aria-label="Catalog">
        {CATALOG_TABS.map((item) => (
          <a
            key={item.id}
            className={`-mb-px border-b-2 px-1 py-2 font-semibold no-underline ${item.id === tab ? 'border-ember text-ink' : 'border-transparent text-muted'}`}
            href={catalogAddress({ tab: item.id })}
            aria-current={item.id === tab ? 'page' : undefined}
          >
            {item.label}
          </a>
        ))}
      </div>
      <div>
        {tab === 'products' ? (
          <>
            <div className="mb-3.5 flex flex-wrap gap-2">
              {catalogChips(SAMPLE_PRODUCTS).map((chip) => (
                <a
                  key={chip.id}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold no-underline ${chip.id === type ? 'bg-charcoal text-white' : 'border border-line-strong bg-white text-ink'}`}
                  href={catalogAddress({ tab: 'products', type: chip.id })}
                  aria-current={chip.id === type ? 'true' : undefined}
                >
                  {chip.label} · {chip.count}
                </a>
              ))}
            </div>
            <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Product</th>
                    <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Type</th>
                    <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Size mm</th>
                    <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">3D</th>
                    <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="border-t border-line px-3 py-3">
                        <span className="block font-bold">{product.sku}</span>
                        <span className="block text-[13px] text-muted">{product.name}</span>
                      </td>
                      <td className="border-t border-line px-3 py-3">{product.type}</td>
                      <td className="border-t border-line px-3 py-3">{product.sizeMm}</td>
                      <td className="border-t border-line px-3 py-3">
                        <ModelCell product={product} />
                      </td>
                      <td className="border-t border-line px-3 py-3">{formatPrice(product.priceEur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-lg font-medium">Coming soon</p>
        )}
      </div>
    </section>
  );
}
