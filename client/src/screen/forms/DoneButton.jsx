export function DoneButton({ label, disabled, onClick }) {
  return (
    <button
      type="button"
      className="mt-3 cursor-pointer rounded-[10px] bg-[#4d6b7c] px-3.5 py-2 text-sm text-[#f7fbfc] disabled:cursor-default disabled:opacity-50"
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
