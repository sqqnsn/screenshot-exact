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

  {
    id: 'F04', name: 'D’Orsay pump', style: 'pump', finish: 'Patent', shade: 'Aubergine',
    feature: 'Cutaway sides · Closed back',
    notes: {
      quarter: 'The sides open between the front and the closed heel cup. The pointed toe and slender heel follow the pump.',
      side: 'Look for the gap between the vamp and heel cup. The sole continues beneath the exposed arch.',
      top: 'The front still narrows to a point. The cutaway sides leave more of the middle of the foot visible.',
      rear: 'The back remains closed. The side cutaways are easier to see from the side.',
    },
    terms: ['shoe:dorsay','shoe:classic-pump','shoe:pointed-toe','shoe:stiletto-heel','shoe:closed-toe'],
  },
  {
    id: 'F05', name: 'T-strap sandal', style: 'sandal', finish: 'Leather', shade: 'Garnet',
    feature: 'Central T-bar · Ankle band',
    notes: {
      quarter: 'A narrow strip runs from the forefoot band up to the ankle band. The rear upright remains in place.',
      side: 'Follow the central strap from the forefoot toward the ankle. The arch remains open at the sides.',
      top: 'The lengthwise strip joins the two crosswise bands over the instep.',
      rear: 'The rear upright supports the ankle band. On a worn foot, the front T-bar is hidden behind the leg.',
    },
    terms: ['shoe:t-strap-sandal','shoe:t-strap','shoe:ankle-strap-sandal','shoe:ankle-strap','shoe:open-toe'],
  },
  {
    id: 'F06', name: 'Kitten-heel mule', style: 'sling', finish: 'Leather', shade: 'Champagne',
    feature: 'Extended vamp · Bare heel',
    notes: {
      quarter: 'The vamp reaches back over the instep while the heel remains open. The almond toe and short heel remain.',
      side: 'Compare the higher edge of the vamp with the bare heel. There is no back strap or buckle.',
      top: 'The vamp covers more of the forefoot and instep. The rear of the shoe stays open.',
      rear: 'The heel is open above the sole. The extended vamp is mostly hidden from behind.',
    },
    terms: ['shoe:heeled-mule','shoe:mule','shoe:vamp','shoe:almond-toe','shoe:kitten-heel'],
  },
  {
    id: 'F07', name: 'Block-heel pump', style: 'pump', finish: 'Patent', shade: 'Aubergine',
    feature: 'Pointed toe · Broad block heel',
    notes: {
      quarter: 'The pump keeps its pointed toe and closed upper. A broad heel replaces the slender stiletto.',
      side: 'The heel reaches the same height as the pump. The open space beneath the waist stays visible.',
      top: 'The pointed outline and opening match the pump. Check the rear view for heel width.',
      rear: 'The heel meets the floor across a broad base. Compare its width with the slender pump heel.',
    },
    terms: ['shoe:block-heel','shoe:classic-pump','shoe:pointed-toe','shoe:heel-to-forefoot-rise','shoe:heel-tip'],
  },
  {
    id: 'F08', name: 'Almond-toe slingback flat', style: 'sling', finish: 'Leather', shade: 'Champagne',
    feature: 'Almond toe · Minimal lift',
    notes: {
      quarter: 'The slingback follows the heel in a lower stance. The toe and open sides remain visible.',
      side: 'Compare the heel seat with the forefoot. The rear sits close to the level of the ball.',
      top: 'The almond toe narrows to a soft tip. The strap leaves the ankle free.',
      rear: 'The back strap follows the heel above a low sole. Compare the side view for the amount of lift.',
    },
    terms: ['shoe:slingback-flat','shoe:almond-toe','shoe:slingback','shoe:flat-heel','shoe:buckle-fastening'],
  },
  {
    id: 'F09', name: 'Penny loafer', style: 'sling', finish: 'Leather', shade: 'Champagne',
    feature: 'Apron seam · Slotted saddle strap',
    notes: {
      quarter: 'Follow the apron seam around the forefoot, then find the slotted strap across the vamp.',
      side: 'The upper encloses the sides and heel. The raised vamp covers the instep without a buckle.',
      top: 'The saddle strap crosses the vamp and has a slit in its center. The apron seam outlines the front panel.',
      rear: 'A closed back surrounds the heel. The slot and apron are easier to see from above.',
    },
    terms: ['shoe:penny-loafer','shoe:loafer-flat','shoe:slip-on','shoe:vamp','shoe:closed-toe'],
  },
]

export const plateFor = (id: unknown) => footwearPlates.find(item => item.id === id)
