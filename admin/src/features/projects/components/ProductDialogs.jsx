import { useState } from 'react';
import { Button } from '../../../shared/ui/Button.jsx';
import { Dialog } from '../../../shared/ui/Dialog.jsx';
import { emptyTexts } from '../../../shared/lang.js';
import { productFieldErrors, productHasErrors } from '../model/products.js';
import { ProductForm } from './ProductForm.jsx';

const EMPTY = { sku: '', name: emptyTexts(), typeId: '', priceEur: '', modelId: '' };

function serverField(err) {
  const field = err?.data?.field;
  if (!field) return null;
  if (field.startsWith('name.')) return { [field]: err.message };
  return { [field]: err.message };
}

export function AddProductDialog({ models, modelsUnavailable, types, typesUnavailable, onCreate, onClose }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    const typeIds = typesUnavailable ? undefined : (types || []).map((type) => type.id);
    const nextErrors = productFieldErrors(values, typeIds);
    if (productHasErrors(nextErrors)) {
      setErrors(nextErrors);
      setFormError('');
      return;
    }
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await onCreate({
        sku: values.sku.trim(),
        name: values.name,
        typeId: values.typeId,
        priceEur: Number(values.priceEur),
        modelId: values.modelId || null,
      });
    } catch (err) {
      const fieldError = serverField(err);
      if (fieldError) setErrors(fieldError);
      else setFormError(err.message || 'Could not add the product');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Add product" onClose={onClose}>
      {formError ? <p className="mb-3 text-danger" role="alert">{formError}</p> : null}
      <ProductForm
        idPrefix="add-product"
        values={values}
        errors={errors}
        models={models}
        modelsUnavailable={modelsUnavailable}
        types={types}
        typesUnavailable={typesUnavailable}
        onChange={setValues}
      />
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={submit}>{busy ? 'Adding…' : 'Add product'}</Button>
      </div>
    </Dialog>
  );
}

export function DeleteProductDialog({ sku, onDelete, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onDelete();
    } catch (err) {
      setError(err.message || 'Could not delete the product');
      setBusy(false);
    }
  }

  return (
    <Dialog title="Delete product" onClose={onClose}>
      <p>Delete product {sku}? This cannot be undone.</p>
      {error ? <p className="mt-3 text-danger" role="alert">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        <Button kind="secondary" onClick={onClose}>Cancel</Button>
        <Button kind="danger" disabled={busy} onClick={confirm}>Delete product</Button>
      </div>
    </Dialog>
  );
}
