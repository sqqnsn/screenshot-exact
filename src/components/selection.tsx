import { useEffect, useState, type ReactNode } from 'react';
import { DownloadFile, ExportDialog } from './export-dialog';
import type { SummaryRow, SummarySection } from '@/lib/exports/format';
import './selection.css';

// Checkboxes target stable IDs, never array positions. A page/filter change
// starts empty. Appending more results does not implicitly check new rows.
export function useSelection(visibleIds: readonly string[], scope: string, viewerIds: readonly string[] = []) {
  const [state, set] = useState(() => ({ scope, ids: new Set<string>(), only: false }));
  const visible = new Set(visibleIds);
  const available = new Set([...visible, ...viewerIds]);
  const ids = state.scope === scope ? [...state.ids].filter(id => available.has(id)) : [];
  const picked = new Set(ids);
  const only = state.only && picked.size > 0;
  const stale = state.scope !== scope || state.ids.size !== picked.size;
  useEffect(() => {
    if (stale) set({ scope, ids: picked, only });
  }, [scope, stale, state, picked, only]);
  function toggle(group: readonly string[], checked: boolean) {
    set(previous => {
      const next = new Set(previous.scope === scope ? previous.ids : []);
      for (const id of group) {
        if (checked && available.has(id)) next.add(id);
        else next.delete(id);
      }
      return { scope, ids: next, only: previous.scope === scope && previous.only && !!next.size };
    });
  }
  return {
    ids, only, visible: [...visible], outside: ids.filter(id => !visible.has(id)).length,
    has: (id: string) => picked.has(id),
    shows: (id: string) => !only || picked.has(id),
    toggle,
    clear: () => set({ scope, ids: new Set<string>(), only: false }),
    focus: () => set({ scope, ids: picked, only: !only }),
  };
}
export type Selection = ReturnType<typeof useSelection>;

export function Pick({ label, checked, mixed = false, disabled = false, onChange, overlay = false, text = 'Select' }: {
  label: string; checked: boolean; mixed?: boolean; disabled?: boolean;
  onChange: (checked: boolean) => void; overlay?: boolean; text?: string;
}) {
  return <label className={'eye-pick' + (overlay ? ' eye-pick-overlay' : '')}>
    <input type="checkbox" aria-label={label} checked={checked} disabled={disabled}
      ref={input => { if (input) input.indeterminate = mixed; }}
      onChange={event => onChange(event.currentTarget.checked)} />
    <span>{text}</span>
  </label>;
}

export function GroupPick({ selection, ids, label, disabled = false, overlay = false, text = 'Select' }: {
  selection: Selection; ids: readonly string[]; label: string; disabled?: boolean; overlay?: boolean; text?: string;
}) {
  const n = ids.filter(selection.has).length;
  return <Pick label={label} text={text} checked={n > 0 && n === ids.length} mixed={n > 0 && n < ids.length}
    disabled={disabled || !ids.length} overlay={overlay} onChange={checked => selection.toggle(ids, checked)} />;
}

export function SelectionBar({ selection: s, noun, children, disabled = false }: {
  selection: Selection; noun: string; children?: ReactNode; disabled?: boolean;
}) {
  if (!s.visible.length && !s.ids.length) return null;
  return <div className="eye-selection" role="group" aria-label={noun + ' selection'} data-active={s.ids.length > 0}>
    <div className="eye-selection-main">
      <GroupPick selection={s} ids={s.only ? s.ids : s.visible} label={'Select all visible ' + noun}
        text="Select all visible" disabled={disabled} />
      <span role="status">{s.ids.length} selected{s.outside > 0 && ' · ' + s.outside + ' from other pages'}</span>
      {s.ids.length > 0 && <>
        <button type="button" disabled={disabled} aria-pressed={s.only} onClick={s.focus}>{s.only ? 'Show all' : 'Selected only'}</button>
        <button type="button" disabled={disabled} onClick={s.clear}>Clear selection</button>
      </>}
    </div>
    {children && <div className="eye-selection-actions">{children}</div>}
  </div>;
}

export function SummaryExport({ section, rows }: { section: SummarySection; rows: SummaryRow[] }) {
  if (!rows.length) return null;
  return <ExportDialog label="Export selected" title={'Selected ' + section + ' · ' + rows.length}
    disabled={false} description="Review the summary before downloading. Images, private notes, source settings and signed links stay out.">
    <DownloadFile name={section} file={{ format: 'the-eye.selection', schemaVersion: 1, section, records: rows }} />
  </ExportDialog>;
}
