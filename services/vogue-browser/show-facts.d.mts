export const showKeys: readonly string[];
export function readShowFacts(keys: readonly string[], root?: Document | DocumentFragment, retainText?: boolean): {
  title: string | null;
  fields: [string, string][];
  description: string | null;
};
