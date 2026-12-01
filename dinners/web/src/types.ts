export interface Dinner {
  id: number; date: string; title: string; theme: string | null; description: string | null;
  capacity: number; seats_taken: number; seats_left: number; created_at: string;
}
export interface AdminReservation {
  id: number; name: string; email: string; party_size: number; created_at: string; cancelled_at: string | null; guests: string[];
}
export interface AdminDinner extends Dinner { reservations: AdminReservation[]; }
export interface Reservation {
  id: number; dinner_id: number; name: string; email: string; party_size: number;
  created_at: string; cancelled_at: string | null; guests: string[];
}
export interface ReservationView { reservation: Reservation; dinner: Pick<Dinner, 'id' | 'date' | 'title' | 'theme' | 'description'>; }
export interface Booked { reservation: Reservation & { token: string }; next: string; }

/** Contract for the menu-building game module served at /taste-game.js. */
export interface TasteGameOptions { reservationId: number; token: string; guestNames: string[]; theme: string | null; dinnerId: number; }
export type MountTasteGame = (el: HTMLElement, opts: TasteGameOptions) => void;
