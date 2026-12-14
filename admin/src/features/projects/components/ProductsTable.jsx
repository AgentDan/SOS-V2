import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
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
        <Field id="product-search" label="Search products" labelHidden className="min-w-[220px]">
          <TextInput
            id="product-search"
            type="search"
            className="w-full"
            placeholder="Search products"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
          />
        </Field>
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
        <Button className="ml-auto">+ Add product</Button>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Product</Th>
            <Th>Type</Th>
            <Th>Size, mm</Th>
            <Th>3D</Th>
            <Th>Price</Th>
          </tr>
        </thead>
        <tbody>
          {products.length ? (
            products.map((product) => (
              <tr
                key={product.id}
                className={`cursor-pointer ${product.id === selectedId ? 'bg-orange-soft shadow-[inset_3px_0_0_var(--color-ember)]' : ''}`}
                tabIndex={0}
                onClick={() => onOpen(product.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') onOpen(product.id);
                }}
              >
                <Td>
                  <span className="block font-semibold">{product.sku}</span>
                  <span className="block text-ui text-muted">{product.name}</span>
                </Td>
                <Td>{product.type}</Td>
                <Td>{product.sizeMm}</Td>
                <Td>
                  {product.hasModel ? <Pill tone="ok">yes</Pill> : <Pill tone="danger">no</Pill>}
                </Td>
                <Td>€ {product.priceEur}</Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="5" className="text-ui text-muted">
                No products match
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
      <p className="mt-2 text-ui text-muted">Sample data. Click a row to open its card.</p>
    </>
  );
}
