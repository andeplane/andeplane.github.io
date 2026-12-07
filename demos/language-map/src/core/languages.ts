/**
 * The curated language table: every language the demo knows about, where its data comes
 * from, and which Unicode CLDR language codes map to it.
 *
 * The universe is the union of
 *  (a) every language with a frequency word list (FrequencyWords / OpenSubtitles 2018),
 *  (b) every "country language" (official or de-facto official somewhere, see
 *      `countries.ts`) that has a PanLex Swadesh-207 list, and
 *  (c) the remaining country languages, listed without data so that the map can still
 *      name them.
 */
import { type ScriptCode } from './scripts.ts';

export interface LanguageSpec {
  /** Stable BCP-47 style id used in every data file, e.g. `nb`, `pt`, `zh-Hans`. */
  readonly id: string;
  /** English name. */
  readonly name: string;
  /** Name of the language in the language itself. */
  readonly nativeName: string;
  /** Primary script of the word data (and of the language where there is no data). */
  readonly script: ScriptCode;
  /** FrequencyWords directory code (`content/2018/<code>/`), or null. */
  readonly freq: string | null;
  /** PanLex language-variety uid of the Swadesh-207 list in the language's script, or null. */
  readonly panlex: string | null;
  /**
   * Optional second PanLex variety that spells the same words phonetically. When present
   * it is what translit mode romanises: the kana list for Japanese (romanising kanji
   * would give Chinese readings), and a Latin transcription for Lao, the only list
   * PanLex has for it (so Lao has no native-mode concept data).
   */
  readonly panlexTranslit?: { readonly uid: string; readonly script: ScriptCode };
  /** CLDR language codes (as used in territoryInfo.json) that resolve to this language. */
  readonly cldr: readonly string[];
}

function lang(
  id: string,
  name: string,
  nativeName: string,
  script: ScriptCode,
  freq: string | null,
  panlex: string | null,
  cldr: readonly string[] = [id],
  panlexTranslit?: { readonly uid: string; readonly script: ScriptCode },
): LanguageSpec {
  return panlexTranslit
    ? { id, name, nativeName, script, freq, panlex, panlexTranslit, cldr }
    : { id, name, nativeName, script, freq, panlex, cldr };
}

/** Sorted by English name within each block; `languages.json` is sorted by name overall. */
export const LANGUAGES: readonly LanguageSpec[] = [
  // --- (a) languages with a frequency list (all but Sinhala and Urdu also have PanLex) ---
  lang('af', 'Afrikaans', 'Afrikaans', 'Latn', 'af', 'afr-000'),
  lang('sq', 'Albanian', 'shqip', 'Latn', 'sq', 'als-000'),
  lang('ar', 'Arabic', 'العربية', 'Arab', 'ar', 'arb-000'),
  lang('hy', 'Armenian', 'հայերեն', 'Armn', 'hy', 'hye-000'),
  lang('eu', 'Basque', 'euskara', 'Latn', 'eu', 'eus-000'),
  lang('bn', 'Bengali', 'বাংলা', 'Beng', 'bn', 'ben-000'),
  lang('bs', 'Bosnian', 'bosanski', 'Latn', 'bs', 'bos-000', ['bs', 'bs_Latn', 'bs_Cyrl']),
  lang('br', 'Breton', 'brezhoneg', 'Latn', 'br', 'bre-000'),
  lang('bg', 'Bulgarian', 'български', 'Cyrl', 'bg', 'bul-000'),
  lang('ca', 'Catalan', 'català', 'Latn', 'ca', 'cat-000'),
  lang('zh-Hans', 'Chinese (Simplified)', '简体中文', 'Hans', 'zh_cn', 'cmn-000', ['zh', 'zh_Hans']),
  lang('zh-Hant', 'Chinese (Traditional)', '繁體中文', 'Hant', 'zh_tw', 'cmn-000', ['zh_Hant']),
  lang('hr', 'Croatian', 'hrvatski', 'Latn', 'hr', 'hrv-000'),
  lang('cs', 'Czech', 'čeština', 'Latn', 'cs', 'ces-000'),
  lang('da', 'Danish', 'dansk', 'Latn', 'da', 'dan-000'),
  lang('nl', 'Dutch', 'Nederlands', 'Latn', 'nl', 'nld-000'),
  lang('en', 'English', 'English', 'Latn', 'en', 'eng-000'),
  lang('eo', 'Esperanto', 'Esperanto', 'Latn', 'eo', 'epo-000'),
  lang('et', 'Estonian', 'eesti', 'Latn', 'et', 'ekk-000'),
  lang('fil', 'Filipino', 'Filipino', 'Latn', 'tl', 'tgl-000', ['fil', 'tl']),
  lang('fi', 'Finnish', 'suomi', 'Latn', 'fi', 'fin-000'),
  lang('fr', 'French', 'français', 'Latn', 'fr', 'fra-000'),
  lang('gl', 'Galician', 'galego', 'Latn', 'gl', 'glg-000'),
  lang('ka', 'Georgian', 'ქართული', 'Geor', 'ka', 'kat-000'),
  lang('de', 'German', 'Deutsch', 'Latn', 'de', 'deu-000'),
  lang('el', 'Greek', 'Ελληνικά', 'Grek', 'el', 'ell-000'),
  lang('he', 'Hebrew', 'עברית', 'Hebr', 'he', 'heb-000'),
  lang('hi', 'Hindi', 'हिन्दी', 'Deva', 'hi', 'hin-000'),
  lang('hu', 'Hungarian', 'magyar', 'Latn', 'hu', 'hun-000'),
  lang('is', 'Icelandic', 'íslenska', 'Latn', 'is', 'isl-000'),
  lang('id', 'Indonesian', 'Bahasa Indonesia', 'Latn', 'id', 'ind-000'),
  lang('it', 'Italian', 'italiano', 'Latn', 'it', 'ita-000'),
  lang('ja', 'Japanese', '日本語', 'Jpan', 'ja', 'jpn-000', ['ja'], { uid: 'jpn-002', script: 'Jpan' }),
  lang('kk', 'Kazakh', 'қазақ тілі', 'Cyrl', 'kk', 'kaz-000'),
  lang('ko', 'Korean', '한국어', 'Hang', 'ko', 'kor-000'),
  lang('lv', 'Latvian', 'latviešu', 'Latn', 'lv', 'lvs-000'),
  lang('lt', 'Lithuanian', 'lietuvių', 'Latn', 'lt', 'lit-000'),
  lang('mk', 'Macedonian', 'македонски', 'Cyrl', 'mk', 'mkd-000'),
  lang('ms', 'Malay', 'Bahasa Melayu', 'Latn', 'ms', 'zsm-000', ['ms', 'ms_Latn', 'ms_Arab']),
  lang('ml', 'Malayalam', 'മലയാളം', 'Mlym', 'ml', 'mal-000'),
  lang('nb', 'Norwegian Bokmål', 'norsk bokmål', 'Latn', 'no', 'nob-000', ['nb', 'no']),
  lang('fa', 'Persian', 'فارسی', 'Arab', 'fa', 'pes-000'),
  lang('pl', 'Polish', 'polski', 'Latn', 'pl', 'pol-000'),
  lang('pt', 'Portuguese', 'português', 'Latn', 'pt', 'por-000'),
  lang('ro', 'Romanian', 'română', 'Latn', 'ro', 'ron-000'),
  lang('ru', 'Russian', 'русский', 'Cyrl', 'ru', 'rus-000'),
  // Serbian is written in both alphabets. The subtitle list is in Latin, so Latin is the
  // script here and the Cyrillic PanLex list is transliterated letter by letter.
  lang('sr', 'Serbian', 'srpski', 'Latn', 'sr', 'srp-000', ['sr', 'sr_Latn', 'sr_Cyrl']),
  // The Sinhala subtitle list is broken upstream (every word with a vowel sign is missing),
  // so the build finds it too thin and Sinhala ends up without data.
  lang('si', 'Sinhala', 'සිංහල', 'Sinh', 'si', null),
  lang('sk', 'Slovak', 'slovenčina', 'Latn', 'sk', 'slk-000'),
  lang('sl', 'Slovenian', 'slovenščina', 'Latn', 'sl', 'slv-000'),
  lang('es', 'Spanish', 'español', 'Latn', 'es', 'spa-000'),
  lang('sv', 'Swedish', 'svenska', 'Latn', 'sv', 'swe-000'),
  lang('ta', 'Tamil', 'தமிழ்', 'Taml', 'ta', 'tam-000'),
  lang('te', 'Telugu', 'తెలుగు', 'Telu', 'te', 'tel-000'),
  lang('th', 'Thai', 'ไทย', 'Thai', 'th', 'tha-000'),
  lang('tr', 'Turkish', 'Türkçe', 'Latn', 'tr', 'tur-000'),
  lang('uk', 'Ukrainian', 'українська', 'Cyrl', 'uk', 'ukr-000'),
  lang('ur', 'Urdu', 'اردو', 'Arab', 'ur', null),
  lang('vi', 'Vietnamese', 'Tiếng Việt', 'Latn', 'vi', 'vie-000'),

  // --- (b) country languages with a PanLex Swadesh list only ---
  lang('ay', 'Aymara', 'Aymar aru', 'Latn', null, 'ayr-000'),
  lang('az', 'Azerbaijani', 'azərbaycan dili', 'Latn', null, 'azj-000', ['az', 'az_Latn', 'az_Cyrl']),
  lang('be', 'Belarusian', 'беларуская', 'Cyrl', null, 'bel-000'),
  lang('my', 'Burmese', 'မြန်မာ', 'Mymr', null, 'mya-000'),
  lang('yue', 'Cantonese', '粵語', 'Hant', null, 'yue-000', ['yue', 'yue_Hant']),
  lang('ch', 'Chamorro', 'Chamoru', 'Latn', null, 'cha-000'),
  lang('fo', 'Faroese', 'føroyskt', 'Latn', null, 'fao-000'),
  lang('fj', 'Fijian', 'Vosa Vakaviti', 'Latn', null, 'fij-000'),
  lang('gil', 'Gilbertese', 'Taetae ni Kiribati', 'Latn', null, 'gil-000'),
  lang('gn', 'Guarani', 'avañeʼẽ', 'Latn', null, 'gug-000'),
  lang('ht', 'Haitian Creole', 'kreyòl ayisyen', 'Latn', null, 'hat-000'),
  lang('ga', 'Irish', 'Gaeilge', 'Latn', null, 'gle-000'),
  lang('km', 'Khmer', 'ខ្មែរ', 'Khmr', null, 'khm-000'),
  lang('ky', 'Kyrgyz', 'кыргызча', 'Cyrl', null, 'kir-000'),
  lang('lo', 'Lao', 'ລາວ', 'Laoo', null, null, ['lo'], { uid: 'lao-000', script: 'Latn' }),
  lang('lb', 'Luxembourgish', 'Lëtzebuergesch', 'Latn', null, 'ltz-000'),
  lang('mg', 'Malagasy', 'Malagasy', 'Latn', null, 'plt-000'),
  lang('mt', 'Maltese', 'Malti', 'Latn', null, 'mlt-000'),
  lang('mi', 'Māori', 'te reo Māori', 'Latn', null, 'mri-000'),
  lang('mh', 'Marshallese', 'Kajin M̧ajeļ', 'Latn', null, 'mah-000'),
  lang('mn', 'Mongolian', 'монгол', 'Cyrl', null, 'khk-000'),
  lang('nn', 'Norwegian Nynorsk', 'norsk nynorsk', 'Latn', null, 'nno-000'),
  lang('pau', 'Palauan', 'a tekoi er a Belau', 'Latn', null, 'pau-000'),
  lang('qu', 'Quechua', 'Runasimi', 'Latn', null, 'quy-000'),
  lang('sm', 'Samoan', 'Gagana Sāmoa', 'Latn', null, 'smo-000'),
  lang('sw', 'Swahili', 'Kiswahili', 'Latn', null, 'swh-000'),
  lang('ty', 'Tahitian', 'reo Tahiti', 'Latn', null, 'tah-000'),
  lang('tg', 'Tajik', 'тоҷикӣ', 'Cyrl', null, 'tgk-000'),
  lang('tet', 'Tetum', 'Tetun', 'Latn', null, 'tdt-000'),
  lang('to', 'Tongan', 'lea faka-Tonga', 'Latn', null, 'ton-000'),
  lang('tk', 'Turkmen', 'türkmen dili', 'Latn', null, 'tuk-000'),
  lang('tvl', 'Tuvaluan', 'Te Ggana Tuvalu', 'Latn', null, 'tvl-000'),
  lang('uz', 'Uzbek', 'oʻzbek', 'Latn', null, 'uzn-000', ['uz', 'uz_Latn', 'uz_Cyrl']),
  lang('wo', 'Wolof', 'Wolof', 'Latn', null, 'wol-000'),
  lang('yo', 'Yoruba', 'Èdè Yorùbá', 'Latn', null, 'yor-000'),

  // --- (c) country languages without any word data (named on the map, never scored) ---
  lang('am', 'Amharic', 'አማርኛ', 'Ethi', null, null),
  lang('bi', 'Bislama', 'Bislama', 'Latn', null, null),
  lang('tzm', 'Central Atlas Tamazight', 'Tamaziɣt', 'Latn', null, null),
  lang('ny', 'Chichewa', 'Chichewa', 'Latn', null, null),
  lang('wni', 'Comorian (Ndzwani)', 'Shindzuani', 'Latn', null, null),
  lang('zdj', 'Comorian (Ngazidja)', 'Shingazidja', 'Latn', null, null),
  lang('dv', 'Dhivehi', 'ދިވެހި', 'Thaa', null, null),
  lang('dz', 'Dzongkha', 'རྫོང་ཁ', 'Tibt', null, null),
  lang('hif', 'Fiji Hindi', 'Fiji Baat', 'Latn', null, null),
  lang('kl', 'Greenlandic', 'kalaallisut', 'Latn', null, null),
  lang('hak', 'Hakka Chinese', '客家話', 'Hant', null, null, ['hak', 'hak_Hant']),
  lang('ho', 'Hiri Motu', 'Hiri Motu', 'Latn', null, null),
  lang('rw', 'Kinyarwanda', 'Ikinyarwanda', 'Latn', null, null),
  lang('rn', 'Kirundi', 'Ikirundi', 'Latn', null, null),
  lang('gv', 'Manx', 'Gaelg', 'Latn', null, null),
  lang('nan', 'Min Nan Chinese', '閩南語', 'Hant', null, null, ['nan', 'nan_Hant']),
  lang('na', 'Nauruan', 'Dorerin Naoero', 'Latn', null, null),
  lang('ne', 'Nepali', 'नेपाली', 'Deva', null, null),
  lang('niu', 'Niuean', 'ko e vagahau Niuē', 'Latn', null, null),
  lang('nd', 'Northern Ndebele', 'isiNdebele', 'Latn', null, null),
  lang('pap', 'Papiamento', 'Papiamentu', 'Latn', null, null),
  lang('ps', 'Pashto', 'پښتو', 'Arab', null, null),
  lang('sg', 'Sango', 'Sängö', 'Latn', null, null),
  lang('sn', 'Shona', 'chiShona', 'Latn', null, null),
  lang('so', 'Somali', 'Soomaali', 'Latn', null, null),
  lang('st', 'Southern Sotho', 'Sesotho', 'Latn', null, null),
  lang('ss', 'Swati', 'siSwati', 'Latn', null, null),
  lang('gsw', 'Swiss German', 'Schwiizertüütsch', 'Latn', null, null),
  lang('ti', 'Tigrinya', 'ትግርኛ', 'Ethi', null, null),
  lang('tpi', 'Tok Pisin', 'Tok Pisin', 'Latn', null, null),
  lang('tkl', 'Tokelauan', 'Gagana Tokelau', 'Latn', null, null),
  lang('tn', 'Tswana', 'Setswana', 'Latn', null, null),
];

const byId = new Map(LANGUAGES.map((l) => [l.id, l]));
const byCldr = new Map<string, LanguageSpec>();
for (const l of LANGUAGES) for (const code of l.cldr) byCldr.set(code, l);

export function languageSpec(id: string): LanguageSpec | undefined {
  return byId.get(id);
}

/**
 * Resolve a CLDR language code (`nb`, `no`, `zh_Hant`, `sr_Latn`, `uz_Cyrl`, …) to a
 * language of the table. Unknown script variants fall back to their base language.
 */
export function languageForCldrCode(code: string): LanguageSpec | undefined {
  return byCldr.get(code) ?? byCldr.get(code.split('_')[0]!);
}
