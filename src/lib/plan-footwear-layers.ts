import type { Parts, View, Finish, LayerId, Step } from './footwear-contract';

const FRONT_ORDER: readonly LayerId[] = [
  'heel',
  'sole',
  'bed',
  'farUpper',
  'farSling',
  'farBand',
  'farAnkle',
  'foot',
  'flank',
  'cup',
  'vamp',
  'toeCap',
  'capSeam',
  'apronSeam',
  'pennyStrap',
  'tBar',
  'foreBand',
  'upright',
  'sling',
  'ankleBand',
  'buckle',
];

const REAR_ORDER: readonly LayerId[] = [
  'heel',
  'sole',
  'bed',
  'farUpper',
  'farBand',
  'farAnkle',
  'farSling',
  'vamp',
  'toeCap',
  'capSeam',
  'apronSeam',
  'pennyStrap',
  'tBar',
  'foreBand',
  'foot',
  'flank',
  'cup',
  'upright',
  'sling',
  'ankleBand',
  'buckle',
];

const FIXED_PARTS: readonly LayerId[] = [
  'heel',
  'sole',
  'bed',
  'foot',
  'capSeam',
  'apronSeam',
  'buckle',
];

const TRANSPARENT_PARTS: readonly LayerId[] = [
  'flank',
  'farBand',
  'foreBand',
  'farAnkle',
  'ankleBand',
  'farSling',
  'sling',
  'upright',
  'tBar',
];

function shouldInclude(
  layer: LayerId,
  parts: Parts,
  view: View,
  worn: boolean,
): boolean {
  const isTop = view === 'top';
  const isRear = view === 'rear';
  const closedDesign = parts.toe !== 'open';
  const bandVamp = parts.vamp === 'band';
  const fullSides = parts.sides === 'full';
  const cupBack = parts.back === 'cup';
  const slingBack = parts.back === 'sling';
  const uprightBack = parts.back === 'upright';
  const hasAnkleBand = parts.ankleBand;
  const tBarVisible = parts.tBar && !(isRear && worn);
  const needsBuckle = hasAnkleBand || slingBack;

  switch (layer) {
    case 'heel':
      return !isTop;

    case 'sole':
    case 'bed':
      return true;

    case 'foot':
      return worn;

    case 'farUpper':
    case 'vamp':
    case 'toeCap':
      return closedDesign;

    case 'farBand':
    case 'foreBand':
      return bandVamp;

    case 'farAnkle':
    case 'ankleBand':
      return hasAnkleBand;

    case 'farSling':
    case 'sling':
      return slingBack;

    case 'flank':
      return fullSides;

    case 'cup':
      return cupBack;

    case 'upright':
      return uprightBack;

    case 'capSeam':
      return parts.capSeam;

    case 'apronSeam':
      return parts.vamp === 'apron';

    case 'pennyStrap':
      return parts.pennyStrap;

    case 'tBar':
      return tBarVisible;

    case 'buckle':
      return needsBuckle;
  }

  const exhaustiveCheck: never = layer;
  return exhaustiveCheck;
}

function materialFor(part: LayerId, finish: Finish): Finish | 'fixed' {
  if (finish === 'Transparent') {
    return TRANSPARENT_PARTS.includes(part) ? 'Transparent' : 'fixed';
  }

  return FIXED_PARTS.includes(part) ? 'fixed' : finish;
}

export function planFootwearLayers(
  parts: Parts,
  view: View,
  worn: boolean,
  finish: Finish,
): readonly Step[] {
  const order = view === 'rear' ? REAR_ORDER : FRONT_ORDER;
  const steps: Step[] = [];

  for (const part of order) {
    if (shouldInclude(part, parts, view, worn)) {
      steps.push({ part, material: materialFor(part, finish) });
    }
  }

  return steps;
}
