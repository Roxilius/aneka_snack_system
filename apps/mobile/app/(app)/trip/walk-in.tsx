import { WalkInHubScreen } from "@/src/features/walk-in";

/**
 * Route tipis — HUB penjualan walk-in, pembeli perorangan di depan van.
 *
 * <b>Tanpa parameter sama sekali</b>, berbeda dari hub outlet (`/trip/activity/[outletId]`).
 * Walk-in tak menempel pada toko mana pun, jadi tak ada id yang perlu dititipkan lewat URL —
 * lingkupnya trip yang sedang berjalan, dan itu dibaca layar dari cache.
 */
export default function WalkInRoute() {
  return <WalkInHubScreen />;
}
