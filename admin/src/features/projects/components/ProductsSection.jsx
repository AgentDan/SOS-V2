import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { useModelOptions } from '../hooks/useModelOptions.js';
import { useTypeOptions } from '../hooks/useTypeOptions.js';
import { useProductList } from '../hooks/useProductList.js';
import { filterProducts, productTypeChips } from '../model/products.js';
import { AddProductDialog, DeleteProductDialog } from './ProductDialogs.jsx';
import { ProductCard } from './ProductCard.jsx';
import { ProductsTable } from './ProductsTable.jsx';

export function ProductsSection({ projectId, onCount, epoch = 0 }) {
  const list = useProductList(projectId);
  const modelOptions = useModelOptions(projectId);
  const typeOptions = useTypeOptions(projectId);
  const [query, setQuery] = useState('');
  const [typeId, setTypeId] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const typeChips = productTypeChips(list.products);
  const activeTypeId = typeChips.some((chip) => chip.id === typeId) ? typeId : 'all';
  const visible = filterProducts(list.products, { query, typeId: activeTypeId });
  const selected = list.products.find((product) => product.id === selectedId) || null;

  useEffect(() => {
    if (activeTypeId !== typeId) setTypeId(activeTypeId);
  }, [activeTypeId, typeId]);

  useEffect(() => {
    if (!list.loading && !list.error) onCount?.(list.products.length);
  }, [list.loading, list.error, list.products.length, onCount]);

  useEffect(() => {
    if (!epoch) return;
    list.reload();
  }, [epoch]);

  async function create(body) {
    const created = await list.create(body);
    setDialog(null);
    setSelectedId(created.id);
  }

  async function refreshModels() {
    await modelOptions.reload();
  }

  async function uploadModel(file, onProgress) {
    await list.uploadModel(selected.id, { filename: file.name, file, onProgress });
    await refreshModels();
  }

  async function removeModel() {
    await list.removeModel(selected.id);
    await refreshModels();
  }

  if (list.loading) {
    return <p className="mt-4 text-sm text-muted" role="status">Loading…</p>;
  }

  if (list.error) {
    return (
      <div className="mt-4 flex items-center justify-between gap-3 rounded-ctl bg-danger-soft px-3.5 py-3 text-danger" role="alert">
        <p>{list.error}</p>
        <Button kind="secondary" onClick={() => list.reload()}>Try again</Button>
      </div>
    );
  }

  return (
    <div className="grid items-start gap-4 grid-cols-2">
      <div>
        <ProductsTable
          products={list.products}
          visible={visible}
          query={query}
          typeId={activeTypeId}
          selectedId={selectedId}
          onQuery={setQuery}
          onType={setTypeId}
          onOpen={setSelectedId}
          onAdd={() => setDialog('add')}
        />
      </div>
      {selected ? (
        <ProductCard
          projectId={projectId}
          product={selected}
          models={modelOptions.models}
          modelsUnavailable={modelOptions.unavailable}
          types={typeOptions.types}
          typesUnavailable={typeOptions.unavailable}
          onSave={(body) => list.update(selected.id, body)}
          onClose={() => setSelectedId(null)}
          onDelete={() => setDialog('delete')}
          onUploadModel={uploadModel}
          onDownloadModel={() => list.downloadModel(selected.modelId)}
          onRemoveModel={removeModel}
        />
      ) : (
        <Card as="aside" className="min-h-[240px] p-4" aria-label="Product details" />
      )}
      {dialog === 'add' ? (
        <AddProductDialog
          models={modelOptions.models}
          modelsUnavailable={modelOptions.unavailable}
          types={typeOptions.types}
          typesUnavailable={typeOptions.unavailable}
          onCreate={create}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog === 'delete' && selected ? (
        <DeleteProductDialog
          sku={selected.sku}
          onDelete={async () => {
            await list.remove(selected.id);
            setSelectedId(null);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </div>
  );
}
