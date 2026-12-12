export interface NannyReview {
  id: string;
  author: string;
  date: string;
  rating: number;
  text: string;
}

export interface Nanny {
  id: string;
  name: string;
  age: number;
  experience: number;
  rating: number;
  reviewCount: number;
  rate: number;
  city: string;
  bio: string;
  skills: string[];
  schedule: string;
  languages: string;
  reviews: NannyReview[];
}

export interface ChildCareRequest {
  childName: string;
  childAge: number;
  hourlyBudget: number;
  schedule: string;
}

export const NANNIES: Nanny[] = [
  {
    id: 'aigul',
    name: 'Айгуль Сейтова',
    age: 42,
    experience: 12,
    rating: 4.9,
    reviewCount: 38,
    rate: 2500,
    city: 'Алматы',
    bio: 'Спокойная и внимательная няня. Помогаю детям исследовать мир через игру, чтение и прогулки. Есть опыт работы с малышами и дошкольниками.',
    skills: ['Первая помощь', 'Развивающие игры', 'Приготовление еды'],
    schedule: 'Будни · полный день',
    languages: 'Русский, казахский',
    reviews: [
      { id: 'a-1', author: 'Мадина', date: '2 декабря', rating: 5, text: 'Айгуль быстро нашла общий язык с дочкой. Всегда пунктуальна и присылает фото с прогулок.' },
      { id: 'a-2', author: 'Данияр', date: '18 ноября', rating: 5, text: 'Очень ответственная и заботливая. Ребёнок каждый раз ждёт встречи.' }
    ]
  },
  {
    id: 'dana',
    name: 'Дана Ахметова',
    age: 34,
    experience: 8,
    rating: 5.0,
    reviewCount: 24,
    rate: 3000,
    city: 'Алматы',
    bio: 'Педагог дошкольного образования. Бережно поддерживаю режим ребёнка, придумываю творческие занятия и много гуляю.',
    skills: ['Педагогическое образование', 'Творчество', 'Подготовка к школе'],
    schedule: 'Гибкий график',
    languages: 'Русский, казахский, английский',
    reviews: [
      { id: 'd-1', author: 'Алия', date: '6 декабря', rating: 5, text: 'Дана очень чуткая, занятия интересные и подходят возрасту.' },
      { id: 'd-2', author: 'Руслан', date: '21 ноября', rating: 5, text: 'Надёжный специалист, всегда держит нас в курсе дня.' }
    ]
  },
  {
    id: 'madina',
    name: 'Мадина Нуртаева',
    age: 29,
    experience: 5,
    rating: 4.8,
    reviewCount: 17,
    rate: 2200,
    city: 'Алматы',
    bio: 'Люблю активные прогулки, настольные игры и книги. Работаю с детьми от двух лет, внимательно отношусь к пожеланиям родителей.',
    skills: ['Прогулки', 'Игры и чтение', 'Уход за малышами'],
    schedule: 'По договорённости',
    languages: 'Русский, казахский',
    reviews: [
      { id: 'm-1', author: 'Жанна', date: '29 ноября', rating: 5, text: 'Доброжелательная и аккуратная. Сыну особенно нравятся её сказки.' },
      { id: 'm-2', author: 'Ермек', date: '9 ноября', rating: 4, text: 'Хорошо ладит с ребёнком, легко договорились о расписании.' }
    ]
  }
];

let childCareRequest: ChildCareRequest = {
  childName: '',
  childAge: 3,
  hourlyBudget: 2500,
  schedule: 'regular'
};
let favoriteNannyIds: string[] = [];
let selectedNannyId = '';

export function getChildCareRequest(): ChildCareRequest {
  return { ...childCareRequest };
}

export function setChildCareRequest(request: ChildCareRequest): void {
  childCareRequest = { ...request };
}

export function getNanny(id: string): Nanny | undefined {
  return NANNIES.find((nanny) => nanny.id === id);
}

export function getFavoriteNannies(): Nanny[] {
  return NANNIES.filter((nanny) => favoriteNannyIds.indexOf(nanny.id) >= 0);
}

export function isFavoriteNanny(id: string): boolean {
  return favoriteNannyIds.indexOf(id) >= 0;
}

export function toggleFavoriteNanny(id: string): boolean {
  if (isFavoriteNanny(id)) {
    favoriteNannyIds = favoriteNannyIds.filter((favoriteId) => favoriteId !== id);
    return false;
  }
  favoriteNannyIds = favoriteNannyIds.concat(id);
  return true;
}

export function selectNanny(id: string): void {
  selectedNannyId = id;
}

export function getSelectedNanny(): Nanny | undefined {
  return getNanny(selectedNannyId);
}
