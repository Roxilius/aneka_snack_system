// Bundle migrasi Drizzle untuk expo-sqlite (format drizzle-kit). File .sql di-inline
// oleh babel-plugin-inline-import → string. drizzle-kit generate akan menimpa file ini.
import journal from "./meta/_journal.json";
import m0000 from "./0000_init.sql";

export default {
  journal,
  migrations: {
    m0000,
  },
};
