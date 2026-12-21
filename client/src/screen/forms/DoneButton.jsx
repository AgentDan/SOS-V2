import { Button } from '../../ui/Button.jsx';

export function DoneButton({ label, disabled, onClick }) {
  return (
    <Button className="mt-3" disabled={disabled} onClick={onClick}>
      {label}
    </Button>
  );
}
