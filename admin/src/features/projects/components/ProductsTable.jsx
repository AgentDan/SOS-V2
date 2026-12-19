import { Button } from '../../../shared/ui/Button.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { FilterChips } from '../../../shared/ui/FilterChips.jsx';
import { Pill } from '../../../shared/ui/Pill.jsx';
import { Table, Td, Th } from '../../../shared/ui/Table.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { productHasModel, productTypeChips } from '../model/products.js';

export function ProductsTable({
  products,
  visible,
  query,
  typeId,
  selectedId,
  onQuery,
  onType,
  onOpen,
  onAdd,
}) {
  const chips = productTypeChips(products);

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
        <Button className="ml-auto" onClick={onAdd}>+ Add product</Button>
      </div>
      {products.length ? (
        <div className="mb-3.5">
          <FilterChips
            label="Filter by type"
            items={chips}
            selected={typeId}
            onSelect={onType}
          />
        </div>
      ) : null}
      <Table>
        <thead>
          <tr>
            <Th>Product</Th>
            <Th>Type</Th>
            <Th>3D</Th>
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
                <Td>
                  {productHasModel(product) ? <Pill tone="ok">yes</Pill> : <Pill tone="danger">no</Pill>}
                </Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan="3" className="text-ui text-muted">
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
