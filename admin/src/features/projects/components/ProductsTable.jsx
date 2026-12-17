import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { countWithoutModel, formatPriceEur, formatProductSize, productHasModel } from '../model/products.js';

export function ProductsTable({
  products,
  visible,
  query,
  chip,
  selectedId,
  onQuery,
  onChip,
  onOpen,
  onAdd,
}) {
  const chips = [
    { id: 'all', label: `All · ${products.length}` },
    { id: 'no-3d', label: `No 3D model · ${countWithoutModel(products)}` },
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
        <Button className="ml-auto" onClick={onAdd}>+ Add product</Button>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Product</Th>
            <Th>Type</Th>
            <Th>Size</Th>
            <Th>3D</Th>
            <Th>Price</Th>
          </tr>
        </thead>
        <tbody>
          {visible.length ? (
            visible.map((product) => (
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
                <Td>{product.type?.name || 'Unknown type'}</Td>
                <Td>{formatProductSize(product.model)}</Td>
                <Td>
                  {productHasModel(product) ? <Pill tone="ok">yes</Pill> : <Pill tone="danger">no</Pill>}
                </Td>
                <Td>{formatPriceEur(product.priceEur)}</Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="5" className="text-ui text-muted">
                {products.length === 0 ? (
                  <span className="flex flex-wrap items-center gap-3">
                    No products yet
                    <Button onClick={onAdd}>+ Add product</Button>
                  </span>
                ) : 'No products match'}
              </Td>
            </tr>
          )}
        </tbody>
      </Table>
    </>
  );
}
