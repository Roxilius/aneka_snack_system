// Wrapper reactivity — titik isolasi kedua untuk swap driver (lihat client.ts).
// Fitur mengimpor useLiveQuery dari sini, bukan dari path driver langsung.
export { useLiveQuery } from "drizzle-orm/expo-sqlite";
