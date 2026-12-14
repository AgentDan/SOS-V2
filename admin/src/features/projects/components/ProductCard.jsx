import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Field } from '../../../shared/ui/Field.jsx';
import { TextInput } from '../../../shared/ui/TextInput.jsx';

export function ProductCard({ product, depth, onDepth, onSave, onClose }) {
  return (
    <Card as="aside" className="p-4">
      <div className="flex justify-between gap-2">
        <div>
          <h2 className="m-0 font-display text-xl font-semibold">{product.sku}</h2>
          <p className="text-ui text-muted">
            {product.name} · type &quot;{product.type}&quot;
          </p>
        </div>
        <button type="button" className="cursor-pointer border-0 bg-transparent text-xl" aria-label="Close product" onClick={onClose}>
          ×
        </button>
      </div>
      <h3 className="mt-3.5 mb-1.5 text-sm font-semibold">Use zone</h3>
      <p className="text-ui text-muted">
        Free space in front of the item. If another item enters it, the client gets an overlap question.
      </p>
      <svg className="my-2 h-auto w-full" viewBox="0 0 280 168" role="img" aria-label="Use zone">
        <rect x="48" y="16" width="184" height="70" rx="6" fill="var(--color-zone-fill)" stroke="var(--color-zone-stroke)" />
        <text x="140" y="56" textAnchor="middle" fontSize="13" fill="var(--color-ink)">
          {product.name}
        </text>
        <rect x="48" y="86" width="184" height="52" rx="4" fill="var(--color-orange-soft)" stroke="var(--color-ember)" strokeDasharray="5 4" />
        <text x="140" y="116" textAnchor="middle" fontSize="12" fill="var(--color-muted)">
          use zone {product.depthMm} mm
        </text>
      </svg>
      <Field id="product-depth" label="Depth forward, mm">
        <TextInput id="product-depth" inputMode="numeric" value={depth} onChange={(event) => onDepth(event.target.value)} />
      </Field>
      <div className="mt-3 flex gap-2">
        <Button onClick={onSave}>Save</Button>
        <Button kind="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Card>
  );
}
