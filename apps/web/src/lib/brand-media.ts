import latteTableImg from '../images/39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp';
import communityTableImg from '../images/3e24036a-1ead-4898-93a9-83d3990c57f1.webp';
import baristaCounterImg from '../images/71d0a836-0feb-40ac-9a1a-340d53262b0f.webp';
import mushroomCroissantImg from '../images/7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp';
import saffronTresLechesImg from '../images/9fa39929-b1aa-497f-a331-ffd641dc6c31.webp';
import heroExteriorImg from '../images/bea78e62-b18f-4510-8a02-42e7223354bc.webp';
import avocadoToastImg from '../images/d44be895-42b9-4f6b-aed3-c6dca0693a00.webp';
import diningRoomImg from '../images/dd8f6c12-6274-4b03-85e6-f76faf32000f.webp';
import basqueCheesecakeImg from '../images/e53e8cc8-00d4-45ce-8815-16be3d59fd62.webp';
import storefrontEntranceImg from '../images/f944d9a0-880c-4e65-a089-97e02f53f749.webp';
import espressoTonicImg from '../images/fe45b221-8714-45a5-a660-b9d510c9dd93.webp';

export type BrandAspect = '3/4' | '4/5' | '16/10' | '1/1';

export interface BrandPhoto {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly aspectRatio: BrandAspect;
  readonly objectPosition?: string;
  readonly caption?: string;
}

export const BRAND_MEDIA = {
  heroExterior: {
    src: heroExteriorImg,
    alt: 'Exterior of Amour and Cafe with olive-green timber framing, brass signage, outdoor tables, and students walking beside the IIIT Kota campus in Ranpur',
    width: 1752,
    height: 2336,
    aspectRatio: '3/4',
    objectPosition: '50% 50%',
    caption: 'Amour and Cafe beside IIIT Kota, Ranpur.',
  },
  diningRoom: {
    src: diningRoomImg,
    alt: 'Sunlight across the Amour and Cafe dining room with a communal walnut table, oxblood banquettes, tall olive-framed windows, and brass pendant lamps',
    width: 2720,
    height: 1530,
    aspectRatio: '16/10',
    objectPosition: '50% 55%',
    caption:
      'Long walnut tables and quiet banquette corners overlooking the Ranpur campus road.',
  },
  latteTable: {
    src: latteTableImg,
    alt: 'Speckled stoneware cup of espresso with poured milk art resting on a walnut saucer and brass spoon beside a croissant on a stone table',
    width: 2048,
    height: 2048,
    aspectRatio: '1/1',
    objectPosition: '50% 50%',
    caption:
      'Espresso textured to order and flaky viennoiserie on travertine tables.',
  },
  communityTable: {
    src: communityTableImg,
    alt: 'Friends and students sharing coffee, pastries, notebooks, and conversation around the central timber table at Amour and Cafe',
    width: 2720,
    height: 1530,
    aspectRatio: '16/10',
    objectPosition: '32% 55%',
    caption:
      'Unhurried afternoon conversation and study sessions in natural daylight.',
  },
  baristaCounter: {
    src: baristaCounterImg,
    alt: 'Barista in an olive apron pouring steamed milk behind the limestone-topped espresso bar beside the pastry vitrine and glass doorway',
    width: 2720,
    height: 1530,
    aspectRatio: '4/5',
    objectPosition: '28% 50%',
    caption:
      'Every espresso, cold brew, and warm bake prepared to order at the counter.',
  },
  storefrontEntrance: {
    src: storefrontEntranceImg,
    alt: 'Streetfront entrance of Amour and Cafe with timber double doors, olive-green millwork, stone planters, and shaded courtyard tables',
    width: 2720,
    height: 1530,
    aspectRatio: '16/10',
    objectPosition: '50% 50%',
    caption:
      'Look for the olive-green timber facade, brass signage, and shaded patio tables.',
  },
} as const satisfies Record<string, BrandPhoto>;

export interface MenuImageAsset {
  readonly path: string;
  readonly filename: string;
  readonly label: string;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly objectPosition?: string;
}

export const MENU_IMAGE_GALLERY: readonly MenuImageAsset[] = [
  {
    path: '/src/images/39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp',
    filename: '39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp',
    label: 'Cappuccino & Stoneware Table',
    src: latteTableImg,
    width: 2048,
    height: 2048,
    objectPosition: '50% 50%',
  },
  {
    path: '/src/images/71d0a836-0feb-40ac-9a1a-340d53262b0f.webp',
    filename: '71d0a836-0feb-40ac-9a1a-340d53262b0f.webp',
    label: 'Barista Pour & Cortado Bar',
    src: baristaCounterImg,
    width: 2720,
    height: 1530,
    objectPosition: '28% 50%',
  },
  {
    path: '/src/images/fe45b221-8714-45a5-a660-b9d510c9dd93.webp',
    filename: 'fe45b221-8714-45a5-a660-b9d510c9dd93.webp',
    label: 'Iced Valencia Orange Espresso Tonic',
    src: espressoTonicImg,
    width: 1752,
    height: 2336,
    objectPosition: '50% 62%',
  },
  {
    path: '/src/images/7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp',
    filename: '7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp',
    label: 'Truffle Mushroom Croissant & Bakes',
    src: mushroomCroissantImg,
    width: 1752,
    height: 2336,
    objectPosition: '50% 64%',
  },
  {
    path: '/src/images/d44be895-42b9-4f6b-aed3-c6dca0693a00.webp',
    filename: 'd44be895-42b9-4f6b-aed3-c6dca0693a00.webp',
    label: 'Avocado Feta Sourdough Tartine',
    src: avocadoToastImg,
    width: 1752,
    height: 2336,
    objectPosition: '50% 72%',
  },
  {
    path: '/src/images/9fa39929-b1aa-497f-a331-ffd641dc6c31.webp',
    filename: '9fa39929-b1aa-497f-a331-ffd641dc6c31.webp',
    label: 'Saffron Pistachio Tres Leches',
    src: saffronTresLechesImg,
    width: 1752,
    height: 2336,
    objectPosition: '50% 64%',
  },
  {
    path: '/src/images/e53e8cc8-00d4-45ce-8815-16be3d59fd62.webp',
    filename: 'e53e8cc8-00d4-45ce-8815-16be3d59fd62.webp',
    label: 'Burnt Basque Cheesecake',
    src: basqueCheesecakeImg,
    width: 1752,
    height: 2336,
    objectPosition: '50% 64%',
  },
  {
    path: '/src/images/3e24036a-1ead-4898-93a9-83d3990c57f1.webp',
    filename: '3e24036a-1ead-4898-93a9-83d3990c57f1.webp',
    label: 'Morning Table & Student Spread',
    src: communityTableImg,
    width: 2720,
    height: 1530,
    objectPosition: '32% 55%',
  },
];

export interface ResolvedMenuMedia {
  readonly src: string;
  readonly alt: string;
  readonly width?: number;
  readonly height?: number;
  readonly objectPosition?: string;
}

const SUPPLIED_MENU_MEDIA: readonly {
  readonly slugs: readonly string[];
  readonly names: readonly string[];
  readonly media: ResolvedMenuMedia;
}[] = [
  {
    slugs: ['placeholder-house-latte', 'cappuccino', 'classic-cold-coffee'],
    names: ['house latte', 'cappuccino', 'classic cold coffee'],
    media: {
      src: latteTableImg,
      alt: 'House espresso served in speckled stoneware with steamed milk art at Amour and Cafe',
      width: 2048,
      height: 2048,
      objectPosition: '50% 50%',
    },
  },
  {
    slugs: ['placeholder-espresso-tonic', 'iced-valencia-orange-espresso-tonic'],
    names: [
      'iced espresso tonic',
      'espresso tonic',
      'iced valencia orange espresso tonic',
    ],
    media: {
      src: espressoTonicImg,
      alt: 'Iced Espresso Tonic in a fluted glass on a walnut coaster with dehydrated blood orange and fresh rosemary',
      width: 1752,
      height: 2336,
      objectPosition: '50% 62%',
    },
  },
  {
    slugs: ['placeholder-mushroom-cheese-croissant', 'truffle-mushroom-croissant'],
    names: [
      'mushroom & cheese croissant',
      'mushroom cheese croissant',
      'truffle mushroom croissant',
    ],
    media: {
      src: mushroomCroissantImg,
      alt: 'Halved flaky croissant filled with sautéed mushrooms, melted cheese, and thyme on a stoneware plate',
      width: 1752,
      height: 2336,
      objectPosition: '50% 64%',
    },
  },
  {
    slugs: [
      'placeholder-avocado-sourdough-toast',
      'avocado-feta-sourdough-tartine',
    ],
    names: [
      'avocado sourdough toast',
      'avocado toast',
      'avocado feta sourdough tartine',
    ],
    media: {
      src: avocadoToastImg,
      alt: 'Smashed avocado on thick-cut sourdough toast topped with crumbled feta, dukkah seeds, pickled red onions, and microgreens',
      width: 1752,
      height: 2336,
      objectPosition: '50% 72%',
    },
  },
  {
    slugs: ['placeholder-basque-cheesecake', 'burnt-basque-cheesecake'],
    names: ['burnt basque cheesecake', 'basque cheesecake'],
    media: {
      src: basqueCheesecakeImg,
      alt: 'Slice of caramelized Burnt Basque Cheesecake with berry compote on a speckled stoneware plate',
      width: 1752,
      height: 2336,
      objectPosition: '50% 64%',
    },
  },
  {
    slugs: ['placeholder-saffron-tres-leches', 'saffron-pistachio-tres-leches'],
    names: ['saffron pistachio tres leches', 'saffron tres leches'],
    media: {
      src: saffronTresLechesImg,
      alt: 'Saffron Pistachio Tres Leches sponge cake soaked in saffron milk, topped with whipped cream, crushed pistachios, and rose petals',
      width: 1752,
      height: 2336,
      objectPosition: '50% 64%',
    },
  },
];

export function resolveImagePathToAssetSrc(rawPath: string): string {
  const trimmed = rawPath.trim();
  const galleryMatch = MENU_IMAGE_GALLERY.find(
    (entry) =>
      entry.path === trimmed ||
      entry.filename === trimmed ||
      trimmed.endsWith(`/${entry.filename}`),
  );
  return galleryMatch ? galleryMatch.src : trimmed;
}

/**
 * Resolves a verified product photograph when available from the server or matched
 * to a supplied Amour and Cafe asset, without fabricating or mismatching imagery.
 */
export function resolveMenuItemMedia(item: {
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string;
}): ResolvedMenuMedia | null {
  if (item.imageUrl) {
    const trimmed = item.imageUrl.trim();
    const galleryMatch = MENU_IMAGE_GALLERY.find(
      (entry) =>
        entry.path === trimmed ||
        entry.filename === trimmed ||
        trimmed.endsWith(`/${entry.filename}`),
    );
    if (galleryMatch) {
      return {
        src: galleryMatch.src,
        alt: item.imageAlt || item.name,
        width: galleryMatch.width,
        height: galleryMatch.height,
        objectPosition: galleryMatch.objectPosition,
      };
    }
    return {
      src: trimmed,
      alt: item.imageAlt || item.name,
    };
  }

  const normalizedName = item.name
    .replace(/^\[PLACEHOLDER\]\s*/i, '')
    .trim()
    .toLowerCase();
  const match = SUPPLIED_MENU_MEDIA.find(
    (entry) =>
      entry.slugs.includes(item.slug) || entry.names.includes(normalizedName),
  );

  return match ? match.media : null;
}
