export type Parts = Readonly<{
  profile: 'highPump' | 'highSandal' | 'low' | 'level'
  heel: 'stiletto' | 'block' | 'kitten' | 'minimal'
  toe: 'pointed' | 'open' | 'almond' | 'closedUnspecified'
  vamp: 'low' | 'band' | 'extended' | 'apron'
  sides: 'full' | 'cutaway' | 'open'
  back: 'cup' | 'upright' | 'sling' | 'bare'
  ankleBand: boolean
  tBar: boolean
  capSeam: boolean
  pennyStrap: boolean
}>
export type Recipe = Readonly<{id: string, parent: string | null, patch: Partial<Parts>}>
export type Issue = 'duplicate' | 'unknown' | 'missing-parent' | 'cycle' | 'incomplete' | 'incompatible'
export type Resolution =
  | {ok: true, parts: Parts, changed: (keyof Parts)[]}
  | {ok: false, issue: Issue, at: string}
export type View = 'quarter' | 'side' | 'top' | 'rear'
export type Finish = 'Patent' | 'Leather' | 'Suede' | 'Satin' | 'Transparent'
export type LayerId =
  | 'heel' | 'sole' | 'bed' | 'farUpper' | 'farBand' | 'farAnkle' | 'farSling'
  | 'foot' | 'flank' | 'cup' | 'vamp' | 'toeCap' | 'capSeam' | 'apronSeam' | 'pennyStrap'
  | 'foreBand' | 'upright' | 'sling' | 'tBar' | 'ankleBand' | 'buckle'
export type Step = Readonly<{part: LayerId, material: Finish | 'fixed'}>
