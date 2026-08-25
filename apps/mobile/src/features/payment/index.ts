export { PaymentScreen } from "./screens/PaymentScreen";
export { OutletPaymentScreen } from "./screens/OutletPaymentScreen";
/**
 * Dipakai tab Trip untuk badge "berapa outlet masih menunggak". Ia dirakit di lapisan `app`
 * bersama lima angka milik fitur lain — `features/*` dilarang saling impor, jadi yang keluar
 * dari sini adalah hooknya, bukan layar yang memakainya.
 */
export { useOutletsWithReceivable, type OutletWithReceivable } from "./hooks";
