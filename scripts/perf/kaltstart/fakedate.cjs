// Feste Serverzeit aus FAKE_T (ISO), nur für Messläufe.
const T = Date.parse(process.env.FAKE_T);
const D = Date;
class FD extends D { constructor(...a) { if (a.length) super(...a); else super(T); } static now() { return T; } }
globalThis.Date = FD;
