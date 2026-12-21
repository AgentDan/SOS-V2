export function Picture({ image, label }) {
  if (image) {
    return (
      <img
        src={image}
        alt={label || ''}
        className="h-24 w-full rounded-ctl object-cover"
      />
    );
  }
  return (
    <div className="flex h-24 w-full items-center justify-center rounded-ctl border border-line bg-cream px-2 text-center text-xs text-muted">
      {label}
    </div>
  );
}
