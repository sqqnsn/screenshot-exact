export function readLandingLooks(expected: string, root?: Document | DocumentFragment): Array<{ src: string; lookNumber: number }>;
export function readActiveRunwayPhoto(): {
  src: string | null;
  lookNumber?: number;
  credit: string | null;
  model: string | null;
} | null;
export function vogueSubscriberWallVisible(): boolean;
export function readRunwayPhotos(): Array<{
  src: string; lookNumber: number; lookDocumented: boolean; role?: 'detail' | 'runway';
}>;
