// Paket ini MEMBUAT aturan untuk seluruh monorepo, tapi lama tak diperiksa oleh
// aturannya sendiri: tanpa config di sini, `base.js` dan `library.js` adalah satu-satunya
// JS di workspace yang lolos lint sepenuhnya — padahal justru merekalah penegaknya.
//
// Memakai `base`, bukan `library`: isi paket ini adalah config Node murni, dan `library`
// melarang I/O yang wajar dipakai config.
import { base } from "./base.js";

export default base;
