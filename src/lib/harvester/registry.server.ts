import { commonsAdapter } from './commons.server';
import { packageAdapter } from './package.server';
import type { SourceAdapter } from './contracts';
export const adapters: Record<'commons' | 'package', SourceAdapter> = { commons: commonsAdapter, package: packageAdapter };
// Additional APIs and permitted website parsers must be registered here only after
// verifying access terms, robots restrictions, media rights, and allowed hosts.
// No arbitrary URL scraping adapter or browser access-control bypass exists.
