import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import './pieces.css';

const PieceStudy = lazy(() => import('./piece-study'));

export function PieceButton({ referenceId, pieceId, disabled = false, children = 'Study pieces', className = 'secondary-button' }: {
  referenceId: string; pieceId?: string; disabled?: boolean; children?: ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [guard, setGuard] = useState<'idle' | 'editing' | 'saving'>('idle');
  return <Dialog open={open} onOpenChange={next => {
    if (!next && (guard === 'saving' || (guard === 'editing' && !window.confirm('Discard the unsaved piece?')))) return;
    setGuard('idle'); setOpen(next);
  }}>
    <DialogTrigger asChild><button type="button" className={className} disabled={disabled}>{children}</button></DialogTrigger>
    {open && <DialogContent className="piece-dialog">
      <div className="piece-head">
        <DialogTitle>Piece study</DialogTitle>
        <DialogDescription>Record garments, footwear and accessories separately. Link only views that show the same piece.</DialogDescription>
      </div>
      <Suspense fallback={<p role="status">Opening piece study…</p>}>
        <PieceStudy referenceId={referenceId} initialId={pieceId ?? null} setGuard={setGuard} />
      </Suspense>
    </DialogContent>}
  </Dialog>;
}
