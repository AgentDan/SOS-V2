import { useEffect, useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { Tabs } from '../../../shared/ui/Tabs.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';
import { asTexts, pick } from '../../../shared/lang.js';
import { formatPriceInput, productFieldErrors, productHasErrors } from '../model/products.js';
import { ProductForm } from './ProductForm.jsx';
import { ProductModelPane } from './ProductModelPane.jsx';

function valuesFrom(product) {
  return {
    sku: product.sku,
    name: asTexts(product.name),
    typeId: product.typeId || '',
    priceEur: formatPriceInput(product.priceEur),
    modelId: product.modelId || '',
    useZoneDepthMm: String(product.useZoneDepthMm ?? 0),
  };
}

const PRODUCT_TABS = [
  { id: 'details', label: 'Details' },
  { id: 'zone', label: 'Use zone' },
  { id: 'model', label: '3D model' },
];

function ProductActions({ busy, onSave, onClose, onDelete }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Button disabled={busy} onClick={onSave}>{busy ? 'Saving…' : 'Save'}</Button>
      <Button kind="secondary" onClick={onClose}>Close</Button>
      <Button kind="danger" onClick={onDelete}>Delete product</Button>
    </div>
  );
}

export function ProductCard({
  projectId,
  product,
  models,
  modelsUnavailable,
  types,
  typesUnavailable,
  onSave,
  onClose,
  onDelete,
  onUploadModel,
  onDownloadModel,
  onRemoveModel,
}) {
  const [values, setValues] = useState(() => valuesFrom(product));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('details');
  const depthText = String(values.useZoneDepthMm ?? '').trim();
  const depthNumber = /^\d+$/.test(depthText) ? Number(depthText) : 0;
  const typeName = product.type?.name || 'Unknown type';
  const typeIds = typesUnavailable ? undefined : (types || []).map((type) => type.id);

  useEffect(() => {
    setValues(valuesFrom(product));
    setErrors({});
    setFormError('');
  }, [product.id, product.updatedAt]);

  async function save() {
    const nextErrors = productFieldErrors(values, typeIds);
    if (productHasErrors(nextErrors)) {
      setErrors(nextErrors);
      setFormError('');
      if (nextErrors.sku || productHasErrors({ name: nextErrors.name }) || nextErrors.typeId || nextErrors.priceEur) setTab('details');
      else if (nextErrors.useZoneDepthMm) setTab('zone');
      return;
    }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await onSave({
        sku: values.sku.trim(),
        name: values.name,
        typeId: values.typeId,
        priceEur: Number(values.priceEur),
        modelId: values.modelId || null,
        useZoneDepthMm: Number(values.useZoneDepthMm),
      });
    } catch (err) {
      const field = err?.data?.field;
      if (field) setErrors({ [field]: err.message });
      else setFormError(err.message || 'Could not save the product');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="aside" className="p-4">
      <div className="flex justify-between gap-2">
        <div>
          <h2 className="m-0 font-display text-xl font-semibold">{values.sku || product.sku}</h2>
          <p className="text-ui text-muted">
            {pick(values.name, 'ru')} · type &quot;{typeName}&quot;
          </p>
        </div>
        <button type="button" className="cursor-pointer border-0 bg-transparent text-xl" aria-label="Close product" onClick={onClose}>
          ×
        </button>
      </div>
      <Tabs label="Product" tabs={PRODUCT_TABS} selected={tab} onSelect={setTab} />
      {tab === 'model' ? (
        <ProductModelPane
          projectId={projectId}
          product={product}
          storageOff={modelsUnavailable}
          onUpload={onUploadModel}
          onDownload={onDownloadModel}
          onRemove={onRemoveModel}
        />
      ) : tab === 'zone' ? (
        <>
          {formError ? <p className="text-danger" role="alert">{formError}</p> : null}
          <p className="mt-0 text-ui text-muted">
            Free space in front of the item. If another item enters it, the client gets an overlap question.
          </p>
          <svg className="mx-auto my-1 block h-28 w-auto max-w-full" viewBox="0 0 280 168" role="img" aria-label="Use zone">
            <rect x="48" y="16" width="184" height="70" rx="6" fill="var(--color-zone-fill)" stroke="var(--color-zone-stroke)" />
            <text x="140" y="56" textAnchor="middle" fontSize="13" fill="var(--color-ink)">
              {pick(values.name, 'ru')}
            </text>
            <rect x="48" y="86" width="184" height="52" rx="4" fill="var(--color-orange-soft)" stroke="var(--color-ember)" strokeDasharray="5 4" />
            <text x="140" y="116" textAnchor="middle" fontSize="12" fill="var(--color-muted)">
              use zone {depthNumber} mm
            </text>
          </svg>
          <Field id="product-depth" label="Depth forward, mm" error={errors.useZoneDepthMm}>
            <TextInput
              id="product-depth"
              inputMode="numeric"
              value={values.useZoneDepthMm}
              onChange={(event) => setValues({ ...values, useZoneDepthMm: event.target.value })}
            />
          </Field>
          <ProductActions busy={busy} onSave={save} onClose={onClose} onDelete={onDelete} />
        </>
      ) : (
        <>
          {formError ? <p className="text-danger" role="alert">{formError}</p> : null}
          <div>
            <ProductForm
              idPrefix="edit-product"
              values={values}
              errors={errors}
              models={models}
              modelsUnavailable={modelsUnavailable}
              types={types}
              typesUnavailable={typesUnavailable}
              knownModel={product.model}
              knownType={product.type}
              showSize
              onChange={setValues}
            />
          </div>
          <ProductActions busy={busy} onSave={save} onClose={onClose} onDelete={onDelete} />
        </>
      )}
    </Card>
  );
}
