import type { Lang } from "../i18n";

/**
 * Prestigebauten: name of a building step as a THING, for the building's name on the map ("Stadtturm: Fundament").
 * The build menu names the same steps as work to be done ("Fundament legen") and keeps its own texts
 * (i18n.ts `monuments[key].steps`). Only steps whose menu text is such an activity are listed here, each derived from
 * that text by dropping the verb; `null` and every monument not listed use the menu text as it is.
 */
export const MONUMENT_STAGE: Record<Lang, Record<string, (string | null)[]>> = {
  de: {
    belfry: ["Fundament", "Mauerwerk", "Glockenstube", "Glockenweihe"],
    theater: [null, "Galerien", null],
    university: ["Grundstein", "Hörsäle", null, null],
    orangery: ["Beete", "Kreuzgang", null],
    harvest: ["Tenne", "Fachwerk", "Erntekrone"],
    guildtower: ["Sockel", "Turmschaft", "Schieferhaube"],
    lighthouse: ["Kaimauer", "Turm", "Leuchtfeuer"],
  },
  en: {
    belfry: ["Foundation", "Stonework", "Bell chamber", "Consecration of the bell"],
    theater: [null, "Galleries", null],
    university: ["Cornerstone", "Lecture halls", null, null],
    orangery: ["Terraces", "Glasshouse", null],
    harvest: ["Threshing floor", "Timber frame", "Harvest crown"],
    guildtower: ["Plinth", "Tower", "Slate cap"],
    lighthouse: ["Quay wall", "Tower", "Beacon"],
  },
  fr: {
    belfry: ["Fondations", "Maçonnerie", "Chambre des cloches", "Bénédiction de la cloche"],
    theater: [null, "Galeries", null],
    university: ["Première pierre", "Amphithéâtres", null, null],
    orangery: ["Terrasses", "Serre", null],
    harvest: ["Aire", "Charpente", "Couronne d'épis"],
    guildtower: ["Socle", "Tour", "Toit d'ardoise"],
    lighthouse: ["Quai", "Tour", "Feu"],
  },
  es: {
    belfry: ["Cimientos", "Mampostería", "Sala de campanas", "Bendición de la campana"],
    theater: [null, "Galerías", null],
    university: ["Primera piedra", "Aulas", null, null],
    orangery: ["Terrazas", "Invernadero", null],
    harvest: ["Era", "Entramado", "Corona de espigas"],
    guildtower: ["Zócalo", "Torre", "Chapitel de pizarra"],
    lighthouse: ["Muelle", "Torre", "Faro"],
  },
  ar: {
    belfry: ["الأساس", "البناء الحجري", "حجرة الجرس", null],
    theater: [null, "الشرفات", null],
    university: ["حجر الأساس", "قاعات الدرس", null, null],
    orangery: ["المصاطب", "البيت الزجاجي", null],
    harvest: ["البيدر", "الهيكل الخشبي", "تاج السنابل"],
    guildtower: ["القاعدة", "البرج", "القبة الأردوازية"],
    lighthouse: ["رصيف الميناء", "البرج", "المنارة"],
  },
  hi: {
    belfry: ["नींव", "पत्थर की दीवारें", "घंटा-कक्ष", null],
    theater: [null, "दीर्घाएँ", null],
    university: ["आधारशिला", "व्याख्यान कक्ष", null, null],
    orangery: ["छतें", "काँच-घर", null],
    harvest: ["खलिहान का फ़र्श", "काठ-ढाँचा", "बालियों का मुकुट"],
    guildtower: ["चबूतरा", "मीनार", "स्लेट की छत"],
    lighthouse: ["घाट की दीवार", "मीनार", "दीप"],
  },
  zh: {
    belfry: ["地基", "石墙", "钟室", "大钟祝圣"],
    theater: [null, "看台", null],
    university: ["基石", "讲堂", null, null],
    orangery: ["台地", "玻璃房", null],
    harvest: ["打谷场", "木构架", "麦穗冠"],
    guildtower: ["基座", "塔身", "石板塔顶"],
    lighthouse: ["码头", "塔身", "灯火"],
  },
  ja: {
    belfry: ["基礎", "石壁", "鐘室", "鐘の祝別"],
    theater: [null, "桟敷", null],
    university: ["礎石", "講堂", null, null],
    orangery: ["テラス", "温室", null],
    harvest: ["脱穀場", "木組み", "麦穂の冠"],
    guildtower: ["台座", "塔身", "スレート屋根"],
    lighthouse: ["岸壁", "塔", "灯"],
  },
};
