import type { PersonalDateIcon } from '../types/calendar';

export interface DateIconOption {
  id: PersonalDateIcon;
  label: string;
  src: string;
  keywords: string[];
}

export const DATE_ICONS: DateIconOption[] = [
  {
    id: 'cake',
    label: 'Birthday cake',
    src: '/date-icons/cake.png?v=2',
    keywords: ['birthday', 'bday', 'cake', 'anniversaire', 'cumpleanos', 'geburtstag', 'aniversario', 'aniversário', 'anos'],
  },
  {
    id: 'flowers',
    label: 'Flowers',
    src: '/date-icons/flowers.png?v=2',
    keywords: ['flower', 'bouquet', 'mother', 'mom', 'mãe', 'mae', 'spring', 'garden', 'bloom', 'rose', 'flores', 'ramo'],
  },
  {
    id: 'gift',
    label: 'Gift',
    src: '/date-icons/gift.png?v=2',
    keywords: ['gift', 'present', 'presente', 'christmas', 'natal', 'xmas', 'party', 'festa', 'surprise', 'regalo'],
  },
  {
    id: 'champagne',
    label: 'Celebration',
    src: '/date-icons/champagne.png?v=2',
    keywords: ['cheers', 'champagne', 'new year', 'toast', 'celebrate', 'party', 'eve'],
  },
  {
    id: 'heart',
    label: 'Love & Heart',
    src: '/date-icons/heart.png?v=2',
    keywords: ['love', 'valentine', 'date', 'heart', 'sweetheart', 'amor'],
  },
  {
    id: 'rings',
    label: 'Wedding & Anniversary',
    src: '/date-icons/rings.png?v=2',
    keywords: ['wedding', 'casamento', 'anniversary', 'married', 'marriage', 'engagement', 'noivado', 'ring', 'boda'],
  },
  {
    id: 'baby',
    label: 'Baby',
    src: '/date-icons/baby.png?v=2',
    keywords: ['baby', 'shower', 'born', 'birth', 'due date', 'kid', 'child'],
  },
  {
    id: 'paw',
    label: 'Pet',
    src: '/date-icons/paw.png?v=2',
    keywords: ['dog', 'cat', 'pet', 'vet', 'puppy', 'kitten', 'adopt'],
  },
  {
    id: 'airplane',
    label: 'Trip & Flight',
    src: '/date-icons/airplane.png?v=2',
    keywords: ['flight', 'voo', 'trip', 'travel', 'viagem', 'fly', 'airport', 'vacation', 'férias', 'ferias', 'holiday', 'viaje'],
  },
  {
    id: 'sun',
    label: 'Beach & Vacation',
    src: '/date-icons/sun.png?v=2',
    keywords: ['beach', 'summer', 'sun', 'sea', 'holiday', 'island', 'resort'],
  },
  {
    id: 'mountain',
    label: 'Nature & Hiking',
    src: '/date-icons/mountain.png?v=2',
    keywords: ['hike', 'mountain', 'camp', 'camping', 'ski', 'forest', 'nature', 'park'],
  },
  {
    id: 'home',
    label: 'Home',
    src: '/date-icons/home.png?v=2',
    keywords: ['home', 'house', 'move', 'moving', 'family', 'visit', 'dinner'],
  },
  {
    id: 'teacup',
    label: 'Coffee & Gathering',
    src: '/date-icons/teacup.png?v=2',
    keywords: ['coffee', 'tea', 'brunch', 'lunch', 'cafe', 'catchup', 'meeting'],
  },
  {
    id: 'music',
    label: 'Music & Concert',
    src: '/date-icons/music.png?v=2',
    keywords: ['music', 'concert', 'show', 'festival', 'opera', 'band', 'gig', 'recital'],
  },
  {
    id: 'graduation',
    label: 'Graduation & Milestone',
    src: '/date-icons/graduation.png?v=2',
    keywords: ['grad', 'graduation', 'exam', 'school', 'degree', 'diploma', 'university'],
  },
  {
    id: 'star',
    label: 'Special Day',
    src: '/date-icons/star.png?v=2',
    keywords: ['special', 'star', 'launch', 'milestone', 'award', 'event', 'remember'],
  },
];

const ICON_MAP = new Map<PersonalDateIcon, DateIconOption>(
  DATE_ICONS.map((item) => [item.id, item])
);

export function isValidPersonalDateIcon(val: unknown): val is PersonalDateIcon {
  return typeof val === 'string' && ICON_MAP.has(val as PersonalDateIcon);
}

export function getDateIcon(icon?: PersonalDateIcon | null): DateIconOption | null {
  if (!icon) return null;
  return ICON_MAP.get(icon) ?? null;
}

/**
 * Gently suggests a matching icon based on the typed label if the user hasn't explicitly chosen one.
 */
export function suggestDateIcon(title: string): PersonalDateIcon | null {
  const lower = title.toLowerCase();
  for (const item of DATE_ICONS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.id;
    }
  }
  return null;
}
