export function ProductCard({ product, depth, onDepth, onSave, onClose }) {
  return (
    <aside className="rounded-[14px] border border-line bg-white p-4">
      <div className="flex justify-between gap-2">
        <div>
          <h2 className="m-0 font-display text-xl font-bold">{product.sku}</h2>
          <p className="text-[13px] text-muted">
            {product.name} · type &quot;{product.type}&quot;
          </p>
        </div>
        <button type="button" className="cursor-pointer border-0 bg-transparent text-xl" aria-label="Close product" onClick={onClose}>
          ×
        </button>
      </div>
      <h3 className="mt-3.5 mb-1.5 text-sm font-semibold">Use zone</h3>
      <p className="text-[13px] text-muted">
        Free space in front of the item. If another item enters it, the client gets an overlap question.
      </p>
      <svg className="my-2 h-auto w-full" viewBox="0 0 280 168" role="img" aria-label="Use zone">
        <rect x="48" y="16" width="184" height="70" rx="6" fill="#d5ddd4" stroke="#8ea090" />
        <text x="140" y="56" textAnchor="middle" fontSize="13" fill="#1e1f22">
          {product.name}
        </text>
        <rect x="48" y="86" width="184" height="52" rx="4" fill="#f3e6d4" stroke="#c8481e" strokeDasharray="5 4" />
        <text x="140" y="116" textAnchor="middle" fontSize="12" fill="#6b665c">
          use zone {product.depthMm} mm
        </text>
      </svg>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold" htmlFor="product-depth">
        Depth forward, mm
        <input id="product-depth" inputMode="numeric" value={depth} className="h-11 rounded-[10px] border border-line-strong px-3 font-normal" onChange={(event) => onDepth(event.target.value)} />
      </label>
      <div className="mt-3 flex gap-2">
        <button type="button" className="h-10 cursor-pointer rounded-[10px] bg-ember px-3.5 font-semibold text-white" onClick={onSave}>
          Save
        </button>
        <button type="button" className="h-10 cursor-pointer rounded-[10px] border border-line-strong bg-white px-3.5 font-semibold" onClick={onClose}>
          Close
        </button>
      </div>
    </aside>
  );
}
