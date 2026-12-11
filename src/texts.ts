/** UI mətnləri. `{name}` şəklindəki yerlər dəyərlə əvəz olunur. */
export interface TourGenTexts {
  panelTitle: string;
  selectLabel: string;
  selectPlaceholder: string;
  noFlows: string;
  run: string;
  prev: string;
  skip: string;
  stop: string;
  next: string;
  confirm: string;
  goTo: string;
  close: string;
  collapse: string;
  expand: string;
  /** `{current}`, `{total}` */
  stepCounter: string;
  searching: string;
  notFoundTitle: string;
  /** `{seconds}` */
  notFoundText: string;
  finished: string;
  /** `{page}` */
  redirecting: string;
  /** Panel başlığının izahı (sürüşdürmə). */
  dragHint: string;
  /** `input` addımında sahə boş olanda. */
  inputHint: string;
}

export const defaultTexts: TourGenTexts = {
  panelTitle: 'Bələdçi',
  selectLabel: 'Flow',
  selectPlaceholder: 'Flow seçin',
  noFlows: 'Flow yoxdur',
  run: 'İcra et',
  prev: 'Əvvəlki',
  skip: 'Keç',
  stop: 'Dayandır',
  next: 'Növbəti',
  confirm: 'Təsdiqlə',
  goTo: 'Keçid et',
  close: 'Bağla',
  collapse: 'Gizlət',
  expand: 'Aç',
  stepCounter: '{current}/{total}',
  searching: 'Element axtarılır…',
  notFoundTitle: 'Element tapılmadı',
  notFoundText: 'Element {seconds} saniyə ərzində görünmədi. Addımı keçə və ya flow-u dayandıra bilərsiniz.',
  finished: 'Flow tamamlandı',
  redirecting: '{page} səhifəsinə keçilir…',
  dragHint: 'Sürüşdürüb yerini dəyişin, iki dəfə basıb küncə qaytarın',
  inputHint: 'Sahəni doldurun və “Təsdiqlə” düyməsini basın.',
};

export function formatText(template: string, vars: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}
