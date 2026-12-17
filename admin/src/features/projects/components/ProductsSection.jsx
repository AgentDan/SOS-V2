import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { useModelOptions } from '../hooks/useModelOptions.js';
import { useTypeOptions } from '../hooks/useTypeOptions.js';
import { useProductList } from '../hooks/useProductList.js';
import { filterProducts } from '../model/products.js';
import { AddProductDialog, DeleteProductDialog } from './ProductDialogs.jsx';
import { ProductCard } from './ProductCard.jsx';
import { ProductsTable } from './ProductsTable.jsx';

export function ProductsSection({ projectId, onCount, onModelsCount, epoch = 0 }) {
  const list = useProductList(projectId);
  const modelOptions = useModelOptions(projectId);
  const typeOptions = useTypeOptions(projectId);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [dialog, setDialog] = useState(null);
  const visible = filterProducts(list.products, { query, chip });
  const selected = list.products.find((product) => product.id === selectedId) || null;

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
    const next = await modelOptions.reload();
    if (next) onModelsCount?.(next.length);
  }

  async function uploadModel(file) {
    await list.uploadModel(selected.id, { filename: file.name, file });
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
    <div className={selected ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]' : ''}>
      <div>
        <ProductsTable
          products={list.products}
          visible={visible}
          query={query}
          chip={chip}
          selectedId={selectedId}
          onQuery={setQuery}
          onChip={setChip}
          onOpen={setSelectedId}
          onAdd={() => setDialog('add')}
        />
      </div>
      {selected ? (
        <ProductCard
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
      ) : null}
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
