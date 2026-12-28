import { useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { formatExport, type ExportFile, type Format } from '@/lib/exports/format';

export function ExportDialog({ label, title, description, disabled, children }: {
  label: string;
  title: string;
  description: string;
  disabled: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <button type="button" className="secondary-button" disabled={disabled}>
        <Download size={15} aria-hidden="true" />{label}
      </button>
    </DialogTrigger>
    <DialogContent className="archive-dialog grid-cols-1">
      <DialogTitle className="pr-6 font-normal text-2xl">{title}</DialogTitle>
      <DialogDescription>{description}</DialogDescription>
      {open && children}
    </DialogContent>
  </Dialog>;
}

const formats = {
  json: { label: 'JSON', type: 'application/json', hint: 'Versioned data with exact values and IDs.' },
  csv: { label: 'CSV', type: 'text/csv', hint: 'Spreadsheet copy. Possible formulas get a leading apostrophe.' },
  md: { label: 'Markdown', type: 'text/markdown', hint: 'Reading copy with headings and labeled fields.' },
};

export function DownloadFile({ file, name }: { file: ExportFile | null; name: string }) {
  const [format, setFormat] = useState<Format>('json');
  const [error, setError] = useState(false);
  const text = file ? formatExport(file, format) : '';
  const count = !file ? 0 : file.format === 'the-eye.taxonomy' ? file.terms.length : file.records.length;
  const filename = 'the-eye-' + name + '-' + count + '.' + format;

  function download() {
    setError(false);
    try {
      const blob = new Blob([text], { type: formats[format].type + ';charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      try {
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      }
    } catch {
      setError(true);
    }
  }

  return <>
    <fieldset className="grid gap-2 min-w-0">
      <legend className="eyebrow mb-2">File format</legend>
      <div className="flex gap-2 flex-wrap">
        {(['json', 'csv', 'md'] as const).map(key =>
          <button type="button" key={key} className={format === key ? 'primary-button' : 'secondary-button'}
            aria-pressed={format === key} onClick={() => setFormat(key)}>{formats[key].label}</button>)}
      </div>
      <p className="text-muted-foreground text-xs">{formats[format].hint}</p>
    </fieldset>
    {file && <details className="min-w-0">
      <summary className="cursor-pointer break-all">Preview {filename}</summary>
      <pre tabIndex={0} className="mt-2 max-h-[28dvh] overflow-auto whitespace-pre-wrap break-all bg-card p-3 text-xs">{text}</pre>
    </details>}
    <button type="button" className="primary-button" disabled={!count} onClick={download}>
      <Download size={16} aria-hidden="true" /> Download {formats[format].label}
    </button>
    {error && <p role="alert">Couldn’t prepare the file. Try downloading again.</p>}
  </>;
}
