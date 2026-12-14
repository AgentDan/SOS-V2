import { Button } from '../../../shared/ui/Button.jsx';
import { Card } from '../../../shared/ui/Card.jsx';
import { Logo } from '../../../shared/ui/Logo.jsx';

export const CLIENT_DENIED_MESSAGE = 'This account has no access to the admin';

export function DeniedPage({ onLogout }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream p-6">
      <Card className="flex w-full max-w-[420px] flex-col gap-3.5 p-6">
        <Logo withWord />
        <h1 className="m-0 font-display text-2xl font-semibold">No access</h1>
        <p className="m-0 text-muted">{CLIENT_DENIED_MESSAGE}</p>
        <Button className="w-full" onClick={() => onLogout()}>
          Log out
        </Button>
      </Card>
    </main>
  );
}
