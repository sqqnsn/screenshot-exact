import type { Term } from './select-batch';

// Escape once, so escape sequences introduced here never get re-encoded.
export function literal(text: string): string {
  return text.replace(/\s+/g, ' ').trim().replace(/[&<>\\\x60*_\x5b\x5d()#!|~]/g, ch => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    return '\\' + ch;
  });
}

const list = (values: string[]) => values.length ? values.map(literal).join(' · ') : '—';

// A definition starts its own Markdown block. Guard list and rule markers too.
function paragraph(value: string) {
  return literal(value).replace(/^[-+](?= |$)|^-(?= *- *-)/, ch => '\\' + ch)
    .replace(/^(\d{1,9})\.(?= |$)/, '$1\\.') || '—';
}

export function termsMarkdown(terms: readonly Term[]): string {
  if (!terms.length) return '# Clothing study\n\nNo terms selected.\n';
  const blocks = ['# Clothing study'];
  for (const t of terms) {
    blocks.push('## ' + literal(t.name), paragraph(t.definition), [
      '- **ID** ' + literal(t.id),
      '- **Kind** ' + literal(t.kind),
      '- **Category** ' + literal(t.category),
      '- **Aliases** ' + list(t.aliases),
      '- **Parent** ' + (t.parentId === null ? '—' : literal(t.parentId)),
      '- **Related IDs** ' + list(t.relatedIds),
      '- **Source IDs** ' + list(t.sourceIds),
    ].join('\n'));
  }
  return blocks.join('\n\n') + '\n';
}
