export function Picture({ image, label }) {
  if (image) {
    return (
      <img
        src={image}
        alt={label || ''}
        className="h-24 w-full rounded-lg object-cover"
      />
    );
  }
  return (
    <div className="flex h-24 w-full items-center justify-center rounded-lg border border-[#d3dee6] bg-[#e7eef3] px-2 text-center text-xs text-[#3d4d58]">
      {label}
    </div>
  );
}

export function selectedClass(selected) {
  return selected
    ? 'border-[#4d6b7c] bg-[#e7eef3]'
    : 'border-[#d3dee6] bg-white';
}
