import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Side drawer on desktop, bottom sheet on phones. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="round" aria-label="Close" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="sheet-body">{children}</div>
    </dialog>
  );
}
