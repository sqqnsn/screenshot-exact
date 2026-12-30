export const showKeys: readonly string[];
export function readShowFacts(keys: readonly string[], root?: Document | DocumentFragment, retainText?: boolean, pageUrl?: string): {
  title: string | null;
  fields: [string, string][];
  description: string | null;
};
