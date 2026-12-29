import type { Finish, Style } from './shoe-art/ink'
import type { View } from './footwear-drawing'

export const finishes: Finish[] = ['Leather','Patent','Suede','Satin','Transparent']

export type FootwearPlate = {
  id: string
  name: string
  style: Style
  finish: Finish
  shade: string
  feature: string
  notes: Record<View, string>
  terms: string[]
}

// These are illustrations of combinations of existing terms. Plate IDs never
// enter the tag namespace or change the vocabulary version used by exports.
export const footwearPlates: FootwearPlate[] = [
  {
    id: 'F01', name: 'Pointed pump', style: 'pump', finish: 'Patent', shade: 'Aubergine',
    feature: 'Pointed toe · Stiletto heel',
    notes: {
      quarter: 'Follow the opening from the high, closed back to the low dip over the toes. The long point continues beyond the foot.',
      side: 'Trace the steep arch down to the ball of the foot. The heel narrows quickly below its seat, then continues to a fine tip.',
      top: 'Both sides of the toe converge to a single point. The curved opening leaves much of the instep exposed.',
      rear: 'Follow the center seam down the closed back to the slender heel. The wider shape behind it is the underside of the forefoot.',
    },
    terms: ['shoe:classic-pump','shoe:pointed-toe','shoe:closed-toe','shoe:stiletto-heel','shoe:vamp'],
  },
  {
    id: 'F02', name: 'Ankle-strap sandal', style: 'sandal', finish: 'Leather', shade: 'Garnet',
    feature: 'Single forefoot band · Open toe',
    notes: {
      quarter: 'Two narrow bands frame the bare instep. The lower one crosses the ball of the foot, while the upper one circles the ankle.',
      side: 'Look for the narrow strip that joins the ankle strap to the heel seat. The arch remains open on both sides.',
      top: 'Trace the two bands separately. With no lengthwise strap between them, the instep stays open.',
      rear: 'The buckle sits to the outside of the ankle. A single vertical strip carries the strap down to the sole.',
    },
    terms: ['shoe:ankle-strap-sandal','shoe:sandal','shoe:ankle-strap','shoe:open-toe','shoe:forepart'],
  },
  {
    id: 'F03', name: 'Low slingback', style: 'sling', finish: 'Leather', shade: 'Champagne',
    feature: 'Almond toe · Kitten heel',
    notes: {
      quarter: 'The strap returns behind the heel and leaves the ankle free. Compare the open sides with the continuous upper of the pump.',
      side: 'Notice the empty space below the back strap. The short heel curves inward before widening slightly at the tip.',
      top: 'The almond toe tapers to a softly rounded end. The fine curved seam marks the edge of the toe cap.',
      rear: 'The back strap crosses the heel below the ankle. The skin visible underneath it distinguishes this design from a closed back.',
    },
    terms: ['shoe:slingback','shoe:almond-toe','shoe:closed-toe','shoe:kitten-heel','shoe:cap-toe'],
  },
]

export const plateFor = (id: unknown) => footwearPlates.find(item => item.id === id)
