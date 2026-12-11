import BccPage from '@bcc/bcc-design-miniapp/src/core/plugins/pageWrapper';
import snackbar from '@bcc/bcc-design-miniapp/src/base/snackbar/global';
import { device, isCancelled } from '@shared/api/device';
import { back } from '@shared/nav';

// Отзыв о заказе: карточка заказа и курьера → оценка звёздами (rating-star) →
// теги по оценке (chip-group: до 3 — что не так, 4–5 — что понравилось) →
// комментарий (text-area со счётчиком) → до 3 фото (device.pickPhoto + uploader)
// → чаевые (segment-control) → «анонимно» (checkbox) → отправка (мок) → modal.
// Подходит для отзыва о доставке, оценки обслуживания в отделении, NPS.

type Chip = { text: string; index: number; active: boolean; disabled: boolean };
type Photo = { id: number; path: string; name: string; progress: number; done: boolean };

const RATING_TEXT = ['Нажмите на звезду', 'Очень плохо', 'Плохо', 'Нормально', 'Хорошо', 'Отлично'];
const LOW_TAGS = ['Долго', 'Холодное', 'Не всё привезли', 'Невкусно', 'Помятая упаковка', 'Курьер невежлив'];
const HIGH_TAGS = ['Вкусно', 'Быстро', 'Горячее', 'Аккуратная упаковка', 'Вежливый курьер', 'Большие порции'];
const TIPS = [0, 200, 500, 1000];
const MAX_PHOTOS = 3;

const money = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const tagChips = (rating: number): Chip[] =>
  (rating <= 3 ? LOW_TAGS : HIGH_TAGS).map((text, index) => ({ text, index, active: false, disabled: false }));

let nextPhotoId = 1;

BccPage({
  commentRef: null as null | { getFieldValue(): string },
  /** Строка фото, которой коснулись последней (обход onDelete без события). */
  touchedPhotoId: 0,
  timers: [] as ReturnType<typeof setTimeout>[],

  data: {
    order: {
      partner: 'Ресторан «Дастархан»',
      items: 'Заказ № 4821 · 3 позиции · 6 400 ₸',
      when: 'Доставлен сегодня в 19:42',
      courier: 'Ерлан Сапаров',
      courierShort: 'Ерлан',
      courierNote: 'Привёз за 28 минут'
    },
    stars: [1, 2, 3, 4, 5],
    rating: 0,
    ratingText: RATING_TEXT[0],
    tags: [] as Chip[],
    photos: [] as Photo[],
    maxPhotos: MAX_PHOTOS,
    tipItems: TIPS.map((t, id) => ({ id, label: `${money(t)} ₸` })),
    tip: 0,
    anonymous: false,
    sending: false,
    done: false,
    doneText: ''
  },

  onUnload() {
    this.timers.forEach((t) => clearTimeout(t));
  },

  setCommentRef(ref: { getFieldValue(): string }) {
    this.commentRef = ref;
  },

  // обход: rating-star отдаёт в onTap сырое событие своего view, data-* с тега
  // в dataset не попадают — data-value вешаем на обёртку и ловим тап на ней.
  onRate(e: { currentTarget: { dataset: { value: number } } }) {
    const rating = Number(e.currentTarget.dataset.value);
    const prev = this.data.rating;
    // Набор тегов меняется, только когда оценка перешла границу «плохо / хорошо».
    const sameSet = prev > 0 && (prev <= 3) === (rating <= 3);
    this.setData({
      rating,
      ratingText: RATING_TEXT[rating],
      tags: sameSet ? this.data.tags : tagChips(rating)
    });
  },

  // Мультивыбор: каждый тег переключается сам по себе.
  onTag(index: number) {
    this.setData({ tags: this.data.tags.map((c) => (c.index === index ? { ...c, active: !c.active } : c)) });
  },

  // upload-area сам ничего не выбирает — только зовёт onUpload. Фото берём через device.
  async onAddPhoto() {
    if (this.data.photos.length >= MAX_PHOTOS) return;
    let path: string;
    try {
      path = await device.pickPhoto();
    } catch (e) {
      if (isCancelled(e)) return; // закрыл галерею — это нормально
      console.error('[review] pickPhoto', e);
      snackbar.showWarning('Камера и галерея работают только на телефоне');
      return;
    }
    const id = nextPhotoId++;
    const photo: Photo = { id, path, name: `Фото ${this.data.photos.length + 1}`, progress: 0, done: false };
    this.setData({ photos: [...this.data.photos, photo] });
    this.fakeUpload(id);
  },

  /** Мок загрузки: прогресс по 25%. Настоящая — device.upload(url, path). */
  fakeUpload(id: number) {
    const tick = () => {
      const photos = this.data.photos;
      const p = photos.find((x) => x.id === id);
      if (!p) return; // удалили во время загрузки
      const progress = Math.min(100, p.progress + 25);
      this.setData({ photos: photos.map((x) => (x.id === id ? { ...x, progress, done: progress >= 100 } : x)) });
      if (progress < 100) this.timers.push(setTimeout(tick, 300));
    };
    this.timers.push(setTimeout(tick, 300));
  },

  onPhotoTouch(e: { currentTarget: { dataset: { id: number } } }) {
    this.touchedPhotoId = Number(e.currentTarget.dataset.id);
  },

  onDeletePhoto() {
    const id = this.touchedPhotoId;
    const photos = this.data.photos
      .filter((p) => p.id !== id)
      .map((p, i) => ({ ...p, name: `Фото ${i + 1}` }));
    this.setData({ photos });
  },

  async onPreview(e: { currentTarget: { dataset: { id: number } } }) {
    const urls = this.data.photos.map((p) => p.path);
    const current = this.data.photos.findIndex((p) => p.id === Number(e.currentTarget.dataset.id));
    try {
      await device.previewImages(urls, Math.max(0, current));
    } catch (err) {
      console.error('[review] previewImages', err);
    }
  },

  onTip(id: number) {
    this.setData({ tip: id });
  },

  // checkbox не передаёт новое значение — переключаем сами.
  onAnonymous() {
    this.setData({ anonymous: !this.data.anonymous });
  },

  async onSubmit() {
    if (this.data.rating === 0 || this.data.sending) return;
    if (this.data.photos.some((p) => !p.done)) {
      snackbar.showWarning('Дождитесь загрузки фото');
      return;
    }
    const review = {
      rating: this.data.rating,
      tags: this.data.tags.filter((c) => c.active).map((c) => c.text),
      comment: this.commentRef ? this.commentRef.getFieldValue() : '',
      photos: this.data.photos.map((p) => p.path),
      tip: TIPS[this.data.tip],
      anonymous: this.data.anonymous
    };
    this.setData({ sending: true });
    // Здесь — запрос к вашему бэкенду (скилл bcc-state), чаевые — через paymentBridge.
    await new Promise<void>((r) => setTimeout(r, 1000));
    console.log('[review] sent', review);
    this.setData({
      sending: false,
      done: true,
      doneText: review.tip
        ? `Оценка ${review.rating} из 5. Курьер получит ${money(review.tip)} ₸ чаевых`
        : `Оценка ${review.rating} из 5. Отзыв увидит ресторан`
    });
  },

  onCloseDone() {
    this.setData({ done: false });
    back();
  }
});
