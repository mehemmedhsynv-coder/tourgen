export type AuctionStatus = 'active' | 'completed';

export interface Auction {
  id: number;
  title: string;
  status: AuctionStatus;
  winner: string;
  price: number;
}

export const auctions: Auction[] = [
  { id: 101, title: 'Bakı, Nəsimi r. — torpaq sahəsi', status: 'active', winner: '—', price: 120000 },
  { id: 102, title: 'Gəncə — inzibati bina', status: 'active', winner: '—', price: 480000 },
  { id: 201, title: 'Sumqayıt — anbar', status: 'completed', winner: '“Alfa” MMC', price: 95000 },
  { id: 202, title: 'Şəki — mehmanxana', status: 'completed', winner: '“Kür” ASC', price: 1250000 },
  { id: 203, title: 'Lənkəran — kənd təsərrüfatı sahəsi', status: 'completed', winner: 'F.ş. Əliyev R.', price: 64000 },
];

export const courts = [
  { value: 'baku-appeal', label: 'Bakı Apellyasiya Məhkəməsi' },
  { value: 'baku-economic', label: 'Bakı İqtisad Məhkəməsi №1' },
  { value: 'ganja-appeal', label: 'Gəncə Apellyasiya Məhkəməsi' },
];

/** Server və brauzerdə eyni nəticə verən format (toLocaleString ICU-dan asılıdır → hydration xətası). */
export function formatPrice(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
