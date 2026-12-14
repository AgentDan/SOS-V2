import { countWithoutModel } from '../model/project.js';

export function ProductsTable({ project, products, query, chip, selectedId, onQuery, onChip, onOpen }) {
  const chips = [
    { id: 'all', label: `All · ${project.products.length}` },
    { id: 'no-3d', label: `No 3D model · ${countWithoutModel(project.products)}` },
    { id: 'desks', label: 'Desks' },
  ];

  return (
    <>
      <div className="my-3.5 flex flex-wrap items-center gap-2.5">
        <label className="min-w-[220px]" htmlFor="product-search">
          <span className="sr-only">Search products</span>
          <input
            id="product-search"
            type="search"
            className="h-11 w-full rounded-[10px] border border-line-strong bg-white px-3"
            placeholder="Search products"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {chips.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`min-h-9 cursor-pointer rounded-full px-3 font-semibold ${item.id === chip ? 'border border-charcoal bg-charcoal text-white' : 'border border-line-strong bg-white'}`}
              aria-pressed={item.id === chip}
              onClick={() => onChip(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button type="button" className="ml-auto h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white">
          + Add product
        </button>
      </div>
      <div className="overflow-x-auto rounded-[14px] border border-line bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
            <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Product</th>
            <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Type</th>
            <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Size, mm</th>
            <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">3D</th>
            <th scope="col" className="px-3 py-3 text-left text-xs font-semibold text-muted">Price</th>
            </tr>
          </thead>
          <tbody>
            {products.length ? (
              products.map((product) => (
                <tr
                  key={product.id}
                  className={`cursor-pointer ${product.id === selectedId ? 'bg-[#fbe8df] shadow-[inset_3px_0_0_#c8481e]' : ''}`}
                  tabIndex={0}
                  onClick={() => onOpen(product.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') onOpen(product.id);
                  }}
                >
                  <td className="border-t border-line px-3 py-3">
                    <span className="block font-bold">{product.sku}</span>
                    <span className="block text-[13px] text-muted">{product.name}</span>
                  </td>
                  <td className="border-t border-line px-3 py-3">{product.type}</td>
                  <td className="border-t border-line px-3 py-3">{product.sizeMm}</td>
                  <td className="border-t border-line px-3 py-3">
                    {product.hasModel ? (
                      <span className="inline-flex min-w-9 justify-center rounded-full bg-[#e5f4ec] px-2 py-0.5 text-xs font-bold text-ok">yes</span>
                    ) : (
                      <span className="inline-flex min-w-9 justify-center rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger">no</span>
                    )}
                  </td>
                  <td className="border-t border-line px-3 py-3">€ {product.priceEur}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="px-3 py-3 text-[13px] text-muted">
                  No products match
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[13px] text-muted">Sample data. Click a row to open its card.</p>
    </>
  );
}
