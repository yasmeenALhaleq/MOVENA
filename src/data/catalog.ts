import desert from '../assets/art/poster-desert.svg'
import amman from '../assets/art/poster-amman.svg'
import moon from '../assets/art/poster-moon.svg'
import petra from '../assets/art/poster-petra.svg'
import house from '../assets/art/poster-house.svg'
import train from '../assets/art/poster-train.svg'

/* Sample data. Everything here is demo content for the Madar Cinemas tenant and will be
   replaced by the admin (movies, branches, halls, showtimes, prices). */

export type L = { ar: string; en: string }

export type Movie = {
  id: string
  title: L
  tagline: L
  synopsis: L
  genre: L
  minutes: number
  rating: string
  language: L
  director: L
  cast: L
  year: number
  poster: string
  tint: string
}

export const movies: Movie[] = [
  {
    id: 'last-desert',
    title: { ar: 'الصحراء الأخيرة', en: 'The Last Desert' },
    tagline: {
      ar: 'رجلٌ يعبر وادي رم وحده بحثاً عن بئرٍ يقول جدّه إنها لا تجف. رحلة صامتة على ضوء الغروب.',
      en: 'A man crosses Wadi Rum alone, looking for a well his grandfather swore never runs dry. A quiet journey by sunset light.',
    },
    synopsis: {
      ar: 'رجلٌ يعبر وادي رم وحده بحثاً عن بئرٍ يقول جدّه إنها لا تجف. يمشي ثلاثة أيام على ضوء الغروب، ويكتشف أن الطريق إلى البئر أطول من الطريق إلى نفسه.',
      en: 'A man crosses Wadi Rum alone, looking for a well his grandfather swore never runs dry. He walks for three days by sunset light and finds the road to the well is longer than the road to himself.',
    },
    genre: { ar: 'دراما', en: 'Drama' },
    minutes: 128,
    rating: '12+',
    language: { ar: 'عربي · ترجمة إنجليزية', en: 'Arabic · English subtitles' },
    director: { ar: 'ليلى حدّاد', en: 'Layla Haddad' },
    cast: { ar: 'عمر الخطيب، سلمى ناصر', en: 'Omar Al-Khatib, Salma Nasser' },
    year: 2026,
    poster: desert,
    tint: '#7a4a52',
  },
  {
    id: 'amman-nights',
    title: { ar: 'ليل عمّان', en: 'Amman Nights' },
    tagline: {
      ar: 'سائق تاكسي يعرف كل شوارع المدينة، إلا الشارع الذي اختفت فيه أخته.',
      en: 'A taxi driver knows every street in the city, except the one where his sister disappeared.',
    },
    synopsis: {
      ar: 'سائق تاكسي يعرف كل شوارع المدينة، إلا الشارع الذي اختفت فيه أخته. ليلة واحدة، ستة ركّاب، وخريطة لا تشبه عمّان التي يعرفها.',
      en: 'A taxi driver knows every street in the city, except the one where his sister disappeared. One night, six passengers, and a map that looks nothing like the Amman he knows.',
    },
    genre: { ar: 'إثارة', en: 'Thriller' },
    minutes: 112,
    rating: '15+',
    language: { ar: 'عربي · ترجمة إنجليزية', en: 'Arabic · English subtitles' },
    director: { ar: 'سامي نصّار', en: 'Sami Nassar' },
    cast: { ar: 'زيد الرفاعي، دانا خوري', en: 'Zaid Al-Rifai, Dana Khoury' },
    year: 2026,
    poster: amman,
    tint: '#1b2440',
  },
  {
    id: 'moonshadow',
    title: { ar: 'ظل القمر', en: 'Moonshadow' },
    tagline: {
      ar: 'محطة رصد على سفح جبل، وإشارة تعود كل تسعٍ وعشرين ليلة.',
      en: 'An observatory on a mountainside, and a signal that returns every twenty-nine nights.',
    },
    synopsis: {
      ar: 'محطة رصد على سفح جبل، وإشارة تعود كل تسعٍ وعشرين ليلة. عالمة فلك شابة تقرر أن تجيب.',
      en: 'An observatory on a mountainside, and a signal that returns every twenty-nine nights. A young astronomer decides to answer.',
    },
    genre: { ar: 'خيال علمي', en: 'Sci-fi' },
    minutes: 139,
    rating: '12+',
    language: { ar: 'عربي · ترجمة إنجليزية', en: 'Arabic · English subtitles' },
    director: { ar: 'رنا عبيدات', en: 'Rana Obeidat' },
    cast: { ar: 'هبة الزين، خالد الطراونة', en: 'Heba Al-Zein, Khaled Al-Tarawneh' },
    year: 2026,
    poster: moon,
    tint: '#1d2a3d',
  },
  {
    id: 'petra-run',
    title: { ar: 'ركضة البتراء', en: 'Petra Run' },
    tagline: {
      ar: 'سباق ليلي عبر السيق، وجائزة لا يريد أحد أن يعترف بها.',
      en: 'A night race through the Siq, and a prize nobody wants to admit to.',
    },
    synopsis: {
      ar: 'سباق ليلي عبر السيق، وجائزة لا يريد أحد أن يعترف بها. خمسة عدّائين وحارس واحد يعرف ما في نهاية الطريق.',
      en: 'A night race through the Siq, and a prize nobody wants to admit to. Five runners and one guard who knows what waits at the end.',
    },
    genre: { ar: 'أكشن', en: 'Action' },
    minutes: 104,
    rating: '15+',
    language: { ar: 'عربي · ترجمة إنجليزية', en: 'Arabic · English subtitles' },
    director: { ar: 'كريم الزعبي', en: 'Karim Al-Zoubi' },
    cast: { ar: 'يزن عبدالله، ميار حداد', en: 'Yazan Abdallah, Mayar Haddad' },
    year: 2026,
    poster: petra,
    tint: '#8a4a32',
  },
  {
    id: 'house-of-tales',
    title: { ar: 'بيت الحكايات', en: 'House of Tales' },
    tagline: {
      ar: 'جدّة تحكي حكاية كل ليلة، والأحفاد يكتشفون أن كلها حدثت فعلاً.',
      en: 'A grandmother tells a story every night, and the grandchildren find out every one of them really happened.',
    },
    synopsis: {
      ar: 'جدّة تحكي حكاية كل ليلة، والأحفاد يكتشفون أن كلها حدثت فعلاً في البيت نفسه.',
      en: 'A grandmother tells a story every night, and the grandchildren find out every one of them really happened in this very house.',
    },
    genre: { ar: 'عائلي', en: 'Family' },
    minutes: 96,
    rating: 'G',
    language: { ar: 'عربي', en: 'Arabic' },
    director: { ar: 'هبة السعدي', en: 'Heba Al-Saadi' },
    cast: { ar: 'نادية عودة، الطفل آدم سمارة', en: 'Nadia Odeh, Adam Samara' },
    year: 2026,
    poster: house,
    tint: '#6f8a6a',
  },
  {
    id: 'last-train',
    title: { ar: 'آخر قطار', en: 'Last Train' },
    tagline: {
      ar: 'خط الحجاز، عام 1916، ورسالة يجب أن تصل قبل الفجر.',
      en: 'The Hejaz Railway, 1916, and a letter that must arrive before dawn.',
    },
    synopsis: {
      ar: 'خط الحجاز، عام 1916، ورسالة يجب أن تصل قبل الفجر. عامل محطة يكتشف ما تحمله العربة الأخيرة.',
      en: 'The Hejaz Railway, 1916, and a letter that must arrive before dawn. A station worker finds out what the last carriage carries.',
    },
    genre: { ar: 'دراما', en: 'Drama' },
    minutes: 118,
    rating: '15+',
    language: { ar: 'عربي · ترجمة إنجليزية', en: 'Arabic · English subtitles' },
    director: { ar: 'طارق المومني', en: 'Tariq Al-Momani' },
    cast: { ar: 'فراس المصري، لين عازر', en: 'Firas Al-Masri, Leen Azar' },
    year: 2026,
    poster: train,
    tint: '#6b6b72',
  },
]

export type HallType = 'dolby' | 'standard' | 'vip'

export type Hall = { id: string; number: number; type: HallType; label: L }

export type Branch = {
  id: string
  name: L
  address: L
  halls: Hall[]
}

const std = (n: number): Hall => ({ id: `h${n}`, number: n, type: 'standard', label: { ar: 'قياسي', en: 'Standard' } })

export const branches: Branch[] = [
  {
    id: 'abdoun',
    name: { ar: 'عبدون', en: 'Abdoun' },
    address: { ar: 'شارع القاهرة، مجمّع عبدون التجاري', en: 'Cairo Street, Abdoun Mall' },
    halls: [std(1), std(2), { id: 'h3', number: 3, type: 'dolby', label: { ar: 'Dolby Atmos', en: 'Dolby Atmos' } }, std(4), std(5)],
  },
  {
    id: 'sweifieh',
    name: { ar: 'الصويفية', en: 'Sweifieh' },
    address: { ar: 'شارع الوكالات، الطابق الثالث', en: 'Wakalat Street, 3rd floor' },
    halls: [std(1), std(2), std(3), { id: 'h4', number: 4, type: 'vip', label: { ar: 'VIP', en: 'VIP' } }],
  },
  {
    id: 'irbid',
    name: { ar: 'إربد', en: 'Irbid' },
    address: { ar: 'إربد سيتي سنتر، الطابق الثالث', en: 'Irbid City Center, 3rd floor' },
    halls: [std(1), std(2), std(3), std(4), std(5)],
  },
]

export const hallCount: Record<string, number> = { abdoun: 8, sweifieh: 6, irbid: 5 }

export type SectionId = 'front' | 'standard' | 'premium'

/** Base prices per section and hall type, in JOD */
export const prices: Record<HallType, Record<SectionId, number>> = {
  dolby: { front: 5.0, standard: 6.5, premium: 9.0 },
  standard: { front: 4.0, standard: 5.0, premium: 7.5 },
  vip: { front: 9.0, standard: 12.0, premium: 14.0 },
}

/** Offer: Tuesday — shown under the ticket price with the base price struck through */
export const tuesdayOffer = {
  name: { ar: 'عرض الثلاثاء', en: 'Tuesday offer' },
  weekday: 2,
  prices: {
    dolby: { front: 3.5, standard: 4.5, premium: 6.5 },
    standard: { front: 3.0, standard: 3.5, premium: 5.5 },
    vip: { front: 7.0, standard: 9.0, premium: 11.0 },
  } as Record<HallType, Record<SectionId, number>>,
}

export const movieById = (id: string) => movies.find((m) => m.id === id) ?? movies[0]
export const branchById = (id: string) => branches.find((b) => b.id === id) ?? branches[0]
