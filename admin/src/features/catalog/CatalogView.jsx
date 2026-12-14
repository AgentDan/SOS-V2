import { Button } from '../../shared/ui/Button.jsx';
import { Table, Td, Th } from '../../shared/ui/Table.jsx';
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
        <Button>+ Add product</Button>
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
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Type</Th>
                  <Th>Size mm</Th>
                  <Th>3D</Th>
                  <Th>Price</Th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <Td>
                      <span className="block font-semibold">{product.sku}</span>
                      <span className="block text-ui text-muted">{product.name}</span>
                    </Td>
                    <Td>{product.type}</Td>
                    <Td>{product.sizeMm}</Td>
                    <Td>
                      <ModelCell product={product} />
                    </Td>
                    <Td>{formatPrice(product.priceEur)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </>
        ) : (
          <p className="text-lg font-medium">Coming soon</p>
        )}
      </div>
    </section>
  );
}
