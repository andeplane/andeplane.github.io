# Language Similarity Map

Pick a language; the world map is coloured by how similar each country's language is to
it. Two ways of measuring similarity, two ways of spelling:

| | |
|---|---|
| **Shared words** (metric W) | How much the few thousand most common words of two languages overlap, once spellings are reduced to a simplified alphabet. Exact matches only, or also near matches ("fuzzy"). |
| **Same-meaning words** (metric C) | For 207 basic concepts (the Swadesh list: *water*, *two*, *to eat* …), how close the two languages' words for the same concept are spelled. |
| **Romanised** (`translit`) | Every word is first converted to Latin letters, so all languages can be compared. |
| **Own script** (`native`) | Words are compared as written. Languages with different scripts have no score. |

A country takes the best score among its official languages.

The page (`index.html`, `src/main.ts`) is vanilla TypeScript on top of `src/core/` and
`public/data/`; see "The page" below.

## Commands

```sh
npm ci
npm run dev          # the page, at http://127.0.0.1:5173/demos/language-map/
npm run build        # typecheck + tests + vite build; needs no network
npm test             # unit tests (core, tools, page logic) and integrity tests over public/data
npm run report       # nearest languages and score distributions (add ids: -- nb fi ja)

npm run fetch-data   # download the raw sources into data-cache/ (gitignored, ~40 MB)
npm run build-data   # data-cache/ → public/data/ (about 80 s)
```

`fetch-data` needs access to `raw.githubusercontent.com`; behind an HTTPS proxy run it as
`NODE_USE_ENV_PROXY=1 npm run fetch-data`. All URLs are pinned to commits in
`tools/sources.ts`, so a re-fetch gives byte-identical files and `build-data` is
deterministic: the committed `public/data/` can be reproduced exactly. To move to newer
sources, change the commit constants there, then fetch with `-- --force` and rebuild.

## Layout

```
src/core/      pure TypeScript, no Node or DOM APIs: used by the tools, the tests and the UI
  languages.ts   the curated language table (ids, names, scripts, sources, CLDR codes)
  scripts.ts     scripts, native-mode comparability groups
  rules.ts       the rule tables of the normalisation and the script modes (no dependencies)
  normalize.ts   romanize, simplifyLatin, foldNative, wordKey (re-exports rules.ts)
  words.ts       metric W: key lists, exact and fuzzy scores, chance baseline, examples
  concepts.ts    metric C: scores, chance baseline, examples
  panlex.ts      cleaner for the PanLex Swadesh lists
  countries.ts   country-language rule, best-match rule
  data.ts        types of the data files, DataLoader, score lookup
  glosses.ts     the 207 English glosses
src/ui/        the page's decisions, DOM-free and unit-tested
  state.ts       the view state and its URL form (?lang=nb&metric=similar&script=romanized&country=SE)
  defaults.ts    default language from navigator.languages, metric availability and fallback
  locate.ts      the visitor's likely country from the browser's time zone, and what to start from
  timezones.generated.ts   time zone → country, written by tools/build-timezones.ts
  memory.ts      the last view in localStorage; which start wins (address, memory, guess)
  highlights.ts  the first finding in words, and the closest / unexpected / least alike picks
  search.ts      the picker's index and accent-insensitive search over languages and countries
  scale.ts       the six colour classes, legend labels, and the magma colours of both themes
  ranking.ts     country shades, the ranked list, the rows of a country's detail
  caveats.ts     the limitations that are shown next to the languages and pairs they concern
  labels.ts      the words for metrics and script modes
  usage.ts       the anonymous usage events the page reports (see "Usage statistics")
src/view/      the DOM: canvas map (map.ts, geometry.ts), picker, detail panel, examples,
               share link and picture (share.ts)
tools/         fetch-data, build-data, build-timezones, report (run with tsx)
tests/         node --test
public/data/   the committed, processed data (3.96 MB)
```

## The page

- **Start.** The page opens on the visitor: the language comes from `navigator.languages`
  and the country from the browser's time zone (`Intl.DateTimeFormat().resolvedOptions()
  .timeZone`, looked up in a 9 kB table built from `countries-and-timezones`). The guess is
  made on the device and needs no IP lookup. (The page does report usage statistics, see
  [Usage statistics](#usage-statistics).) If the browser's language has no data, the
  country's main language is used; if the two disagree, the country's language is offered
  as one tap ("You seem to be in Mexico. See it from Spanish"). The line under the
  question says what was assumed. `timeZoneCountryProvider` in `src/ui/locate.ts` is the
  one async function to replace if a different source of the country is ever wanted.
- **First visit.** The map lights up outwards from the visitor's language, then the first
  finding is said in words with real numbers and three real word pairs, then the
  invitation to tap a country. About 2.7 s; any tap, key, wheel or scroll skips it; it is
  not replayed on a return visit, for an address that names a language, or with reduced
  motion (same content, no animation).
- **Order of precedence:** the address, then the last view (localStorage key
  `language-map:v1`, wrapped in try/catch), then the guess. A view opened from someone's
  link is not stored until the visitor changes something.
- **The question is the picker.** "How close is the world to …" opens one searchable
  list of languages and countries, with quick picks (yours, your country's, last time,
  widely spoken, worth a look).
- **Map.** Natural Earth 1:50m countries (`world-atlas`, fetched on demand) in an Equal
  Earth projection centred on 11°E, drawn on a canvas. The shapes are projected once;
  panning and zooming only change a transform. They are drawn at one of five levels of
  detail (`topojson-simplify`, about one screen pixel of tolerance for the zoom), which
  is what keeps a full-world frame cheap on a phone. Drag, flick (it coasts), pinch,
  wheel, buttons and keys. Antarctica is left out (no national language). Kosovo,
  Northern Cyprus, Somaliland and the British Indian Ocean Territory have no ISO id in
  the atlas and are matched by name (to `XK`, `CY`, `SO`, `IO`).
- **Colour.** Six classes per metric, roughly doubling in width because the scores are
  heavily right-skewed: 3 / 6 / 12 / 25 / 50 % for identical words and 5 / 10 / 20 / 40 /
  70 % for the other two. Below the first bound is "no measurable similarity". The
  colours are samples of **magma** (`d3-scale-chromatic`'s `interpolateMagma`; a test
  checks them against it): on the dark theme low is a deep purple that recedes into the
  surface and high glows orange to pale yellow, on the light theme the direction is
  reversed. Countries that speak the selected language take the far end plus an outline
  (and a halo on dark); no score is neutral grey **and** hatched. Checked with the dataviz
  palette validator (`--ordinal`) against the map surface of each theme, and a test keeps
  `style.css` and `src/ui/scale.ts` in step. A change of language spreads as a wave from
  the countries that speak it; a change of measure or script cross-fades.
- **State** lives in the query string (`lang`, `metric`, `script`, optional `via`,
  `country`, `detail`). Choosing a language adds a history entry; opening a detail adds
  one that closing (or Back) removes; changing the measure or script replaces the entry.
  `lang` also accepts a plain language tag (`zh`, `no`, `pt-BR`).
- **Sharing.** "Share" uses the Web Share API where there is one and copies the address
  otherwise. "Save as picture" draws "The world seen from …" (map, the three closest
  languages, legend, address) on a canvas in the dark palette and shares or downloads the
  PNG. `public/og.png` (1200×630) is that same card, rendered by the page itself, and is
  what the Open Graph and Twitter tags point to.
- **The way on.** After "Pass it on" comes "More to explore": who made the map and a
  link to the site's projects ("See my other projects"). The footer credits the author
  ("Made by Anders Hafreager", linking to the homepage), next to the "← Anders Hafreager"
  link at the top. Every demo on the site must have these; see `AGENTS.md` in the
  repository root.
- **Layout.** On a phone: question, map from edge to edge, the finding, highlights, list;
  the measure is a bar fixed at the bottom, in reach of the thumb; a country's detail is
  a bottom sheet that can be dragged taller or away. From 700 px, or in a short landscape
  phone, the map fills the window, the panel floats on the left and the detail is a panel
  on the right (over the left panel when there is no room for both).
- **Type.** Gentium Book Plus for words and names (it covers Latin, Cyrillic and Greek
  with one voice), Schibsted Grotesk for the interface. Both self-hosted, subset by
  unicode range, `font-display: swap`.
- `?debug` in the URL exposes `window.__languageMap` (where a country is on screen, the
  zoom, the last frame time, the share card) for browser-driven review scripts.

## Usage statistics

Like every demo on the site, the packaged page carries the site's tracker (added by
`scripts/build-demos.mjs` in the repository root; nothing in this folder loads it). It
sends anonymous events to the site's Mixpanel project. In local development
(`npm run dev`, `npm run preview`) there is no tracker and nothing is sent.

Sent for every demo, with no code here: `Demo.Page Viewed`, `Demo.First Interaction`,
`Demo.Page Left`, `Demo.Site Link Clicked` (the links to the homepage and to "See my
other projects") and `Demo.Outbound Link Clicked`.

Sent by this page through `window.siteTrack` (the whole vocabulary is typed in
`src/ui/usage.ts`; each arrives as `Demo.<name>` with `demo: "language-map"`):

| Event | Properties |
|---|---|
| `Language Selected` | `language`, `how` (`detected`, `remembered`, `link`, `picker`, `country-language`, `offer`, `compare-from`), `via_country`, `metric`, `mode`; `basis` when detected; `picked` and `searched` (true/false) for the picker |
| `Measure Changed` | `metric`, `from` (`control`, `nudge`, `detail`), `language` |
| `Script Mode Changed` | `mode`, `from` (`control`, `detail`, `ranking`), `language` |
| `Country Opened` | `country`, `from` (`map`), `language` |
| `Comparison Opened` | `language`, `compared_language`, `from` (`ranking`, `highlight`, `detail`), `rank` |
| `Ranking Expanded` | `expanded`, `language` |
| `Share Link Used` | `from` (`masthead`, `share-section`), `outcome` (`shared`, `copied`), `language` |
| `Picture Saved` | `outcome` (`shared`, `saved`), `language` |
| `Intro Finished` | `outcome` (`completed`, `skipped`), `seconds` |
| `How It Works Opened` | |
| `Error Shown` | `error` (`data-load`, `map-load`, `word-lists`, `picture`, `share-link`), `http_status` |

The values are language ids, country codes and fixed words. What a visitor types in
the picker is never sent (only whether they typed anything), and the country guessed
from the time zone is not sent either. Mixpanel itself adds the usual technical details
(browser, device, screen size, referrer, the page address) and an approximate location
derived from the IP address, and keeps a random visitor id in `localStorage`. A browser
that sends "Do Not Track" is not tracked at all (Mixpanel's default, which the site keeps).

The page says so under "Data and credits" ("Usage statistics"). Keep that paragraph, this
section and `src/ui/usage.ts` in step: what the page says must be what it sends.

## Data contract

All files are UTF-8 JSON under `public/data/`. Types for every file are in
`src/core/data.ts`; `new DataLoader(import.meta.env.BASE_URL + 'data/')` fetches them.

### Ids

- **Language ids** are BCP-47 style: `en`, `nb` (Norwegian Bokmål), `nn`, `pt`,
  `zh-Hans` (Chinese, Simplified), `zh-Hant` (Chinese, Traditional), `fil` (Filipino /
  Tagalog), `sr` (Serbian, in Latin script), `yue` (Cantonese) … The full list is
  `LANGUAGES` in `src/core/languages.ts`.
- **Country codes** are ISO 3166-1 alpha-2 as used by Unicode CLDR (`NO`, `US`, also `XK`
  for Kosovo and a few CLDR extras such as `EA`, `IC`).
- **Script codes** are ISO 15924 (`Latn`, `Cyrl`, `Arab`, `Hans`, `Hant`, `Jpan` …).
- **Script modes** are `translit` and `native`. **Metrics** (type `Metric`) are
  `words-exact`, `words-fuzzy` and `concepts`.

### `languages.json`

Array, sorted by English name, of every language the map can name (126):

```ts
{ id: string, name: string, nativeName: string, script: ScriptCode,
  hasWords: boolean,      // takes part in metric W; words/<id>.json exists
  hasConcepts: boolean,   // takes part in metric C; present in concepts.json
  wordCount: number,      // words in words/<id>.json, 0 without
  conceptCount: number }  // concepts (of 207) with at least one word, 0 without
```

58 languages have words, 92 have concepts, 33 have neither. The last group is included on
purpose: countries reference them, so the map can say "Amharic — no data".

### `countries.json`

Object keyed by country code (257 territories):

```ts
{ name: string,             // English name
  numeric: string | null,   // ISO 3166-1 numeric, zero-padded to 3 characters
  languages: string[] }     // language ids, most widely spoken first; may be empty
```

- `numeric` equals the feature `id` of the `world-atlas` TopoJSON (`countries-110m.json`,
  `countries-50m.json`). It is `null` for seven CLDR territories without an ISO number
  (`AC`, `CP`, `CQ`, `DG`, `EA`, `IC`, `TA`). Three world-atlas features have no `id` at
  all (Kosovo, N. Cyprus, Somaliland); match Kosovo to `XK` by name if wanted.
- Every id in `languages` exists in `languages.json`, with or without data.
- `languages` is empty for `AQ`, `CP` and `HM` (no population).

### `scores.json`

```ts
{ languages: string[],     // ids with any data (93), in languages.json order
  words:    { translit: W, native: W },
  concepts: { translit: C, native: C } }

W = { exactRaw: Matrix, exact: Matrix, fuzzyRaw: Matrix, fuzzy: Matrix }
C = { raw: Matrix, calibrated: Matrix }
Matrix = (number | null)[][]   // [i][j] for languages[i], languages[j]
```

- All values are in [0, 1], rounded to 4 decimals. Every matrix is symmetric.
- **The map should use `exact`, `fuzzy` and `calibrated`.** These have the share expected
  by chance removed, so unrelated languages sit near 0. `exactRaw`, `fuzzyRaw` and `raw`
  are the uncorrected values, kept for explanation and debugging.
- `null` means "no score", for one of these reasons:
  - one of the languages has no data for the metric (the whole row and column are `null`,
    including the diagonal);
  - `native` mode and the two scripts are not comparable (see "Script groups" below);
  - metric C and the two languages have fewer than 100 concepts in common.
- The diagonal is 1 wherever the language has data for that metric and mode.
- For two Latin-script languages the `native` and `translit` values are identical.
- Use `pairScore(scores, metric, mode, a, b)` and `scoreMatrix(scores, metric, mode)`
  rather than indexing by hand.

### `concepts.json`

```ts
{ glosses: string[207],                          // English, e.g. "water", "to eat"
  words:         { [languageId]: string[207][] },  // per concept: 0–3 cleaned spellings
  translitWords: { [languageId]: string[207][] } } // only "ja" and "lo"
```

- `words[id][c]` are the original spellings (lower-cased, except German and
  Luxembourgish) for concept `c`; an empty array means the language has no word for it.
- `translitWords` holds phonetic spellings that translit mode uses **instead of** `words`:
  Japanese kana (`みず` next to `水`), and a Latin transcription for Lao, which has no
  entry in `words` at all (so Lao has no native-mode concept score).
- `conceptList(concepts, language)` builds the object that `conceptScore` and
  `conceptExamples` take; it hides the two special cases.

### `words/<id>.json`

One file per language with `hasWords`, to be loaded lazily (4–140 kB each, 55 kB on average):

```ts
{ id: string, script: ScriptCode,
  words: string }   // original spellings separated by single spaces, most frequent first
```

- `DataLoader.words(id)` / `wordListFromFile` turn it into `{ id, script, words: string[] }`.
- Keys are **not** stored. `keyListFor(list, mode)` recomputes them with the same code the
  build used and returns `{ keys, words }` (parallel arrays, at most 5000 entries). The
  stored words are exactly the union of what the two modes need; a test checks that this
  reproduces the build.

### Functions for the UI

All exported from `src/core/index.ts`:

| Function | Use |
|---|---|
| `pairScore(scores, metric, mode, a, b)` | score of two languages, or `null` |
| `bestMatchForCountry(scores, country.languages, selectedId, metric, mode)` | `{ languageId, score }` of the country's best-scoring language, or `null` when none has a score. Ties go to the language listed first. |
| `sharedWordExamples(listA, listB, mode, limit, { fuzzy })` | the most frequent shared words (lowest combined rank), with both original spellings, keys and ranks. With `fuzzy: true` near matches come first (`exact: false`), then exact ones; every word appears once. `[]` when the scripts are not comparable. |
| `conceptExamples(conceptsA, conceptsB, mode, limit)` | closest concept pairs: gloss, both original words, keys, similarity. `Infinity` as limit returns all shared concepts. |
| `conceptScore(conceptsA, conceptsB, mode)` | recomputes metric C for a pair (`raw`, `baseline`, `calibrated`, `shared`) |
| `wordKey(word, script, mode)` | the comparison key of a word |
| `SIMPLIFY_LATIN_STEPS`, `LATIN_LETTER_FOLDS`, `SIMPLIFIED_ALPHABET_RULES`, `FOLD_NATIVE_NOTES`, `ARABIC_LETTER_FOLDS` … | the normalisation rules, for display |
| `SCRIPTS`, `sameScriptGroup(a, b)` | script names; whether two scripts are comparable natively |

## Method

### Languages and countries

The language universe is every language with a frequency list, plus every country
language with a Swadesh list, plus the remaining country languages (named, never scored).

A country's languages are the ones Unicode CLDR marks `official` or `de_facto_official`
for it (`official_regional` does not count), ordered by share of the population; if there
is none, the single most widely spoken language. CLDR codes are mapped to our ids through
the language table (`no` and `nb` → `nb`; `zh` → `zh-Hans`; `zh_Hant` → `zh-Hant`;
`sr`, `sr_Latn` → `sr`; `az_Cyrl` → `az`; …) and duplicates are dropped.

### Keys

Both metrics compare **keys**, not spellings.

- `romanize(word)`: [`any-ascii`](https://github.com/anyascii/anyascii), lower-cased.
- `simplifyLatin(word)`: lower-case → strip diacritics (NFD) → fold special letters
  (æ→ae, ø→o, œ→oe, ß→ss, đ/ð→d, þ→th, ł→l, ı→i, …) → drop everything but a–z → merge
  look-alike spellings (`ck`,`c`,`q`→`k`; `ph`→`f`; `w`→`v`; `y`→`i`; `z`→`s`; `x`→`ks`)
  → collapse doubled letters.
- `foldNative(word, script)`: the word stays in its script; only spelling noise goes.
  Cyrillic: stress accents, ё→е. Greek: accents, ς→σ. Arabic script: short-vowel marks
  and tatweel, plus the letter variants that Arabic, Persian and Urdu encode differently
  (ی/ي, ک/ك, hamza carriers, ة→ه). Hebrew: niqqud. Abugidas, Hangul, Han: nothing (vowel
  signs are spelling). **Latin: the same as the translit key**, so both modes agree.
- translit key = `simplifyLatin(romanize(word))`; native key = `foldNative(word, script)`.

**Script groups.** Native mode compares two languages only when their scripts are in the
same group. Each script is its own group, except that `Hans`, `Hant` and `Jpan` share one:
Simplified Chinese, Traditional Chinese and Japanese have thousands of characters in
common. No conversion between Simplified and Traditional is applied in native mode, which
is why Simplified–Traditional is about 0.46 natively and 0.81 romanised.

### Metric W: shared words

Per language (`tools/build-data.ts`, `tools/frequency.ts`, `src/core/words.ts`):

1. Read the subtitle frequency list (most frequent word first, with counts).
2. Chinese only: keep words written entirely in the everyday character set of the list
   (GB 2312 for Simplified, Big5 level 1 for Traditional). This removes words in the other
   character set and text decoded with the wrong encoding (3 % and 5 % of the tokens).
3. Latin-script lists except English: **remove untranslated English.** If a share ε of a
   corpus is English text, every English word shows up at about ε times its English
   frequency. ε is estimated as the median of that ratio over the 100 most common English
   words (between 0 and 1.1 % depending on the language); words that also occur in the English
   list and are no more frequent than 30·ε times their English frequency are dropped.
   Words the language really uses are far above that line.
4. Drop tokens with digits or punctuation (clitic fragments such as `'s`, `l'`) and tokens
   not written in the language's script (Latin words inside the Russian list, Thai
   mojibake).
5. **Keep the common words only:** stop where the words so far account for 95 % of the
   running words. This matters for Vietnamese, whose words are single syllables: about 800
   syllables cover 95 % of the text and the next 4000 "words" are almost all film
   character names. It also trims the lists from very small corpora.
6. **Remove international noise:** keys that are among the top keys of at least a quarter
   of all languages (753 keys: `john`, `maria`, `okay`, `amerika`, `taksi`, and short
   strings that exist everywhere by coincidence). No language family is that large (the
   biggest, Slavic, has 11 of 58 lists), so such a key says nothing about who is close to
   whom.
7. Compute keys; drop keys that are too short; keep the first occurrence of each key; keep
   the first 5000 keys. Minimum length: 3 letters in translit mode and for native
   alphabets and abjads (the number of possible keys must comfortably exceed the list
   size, otherwise matches are coincidences between particles); 3 code points for
   abugidas; 2 syllable blocks for Hangul; 1 character for Han (a character is a morpheme,
   not a sound), but 2 for kana-only tokens, which also discards the single-kana
   fragments of the poorly tokenised Japanese list.
8. A list with fewer than 500 keys is not used (Sinhala: the upstream list has lost every
   word with a vowel sign).

Lists shorter than 5000 keys: Vietnamese 572, Urdu 2011, Breton 2718, Kazakh 3758,
Hindi 3932, Japanese 4121, Filipino 4466, Afrikaans 4605 (translit).

Scores for lists KA, KB:

- **`exactRaw`** = |KA ∩ KB| / min(|KA|, |KB|).
- **`fuzzyRaw`**: a key also counts as shared when the other list has a key within a small
  Levenshtein distance: 0 for keys shorter than 5 letters, 1 for 5–8 letters, 2 from 9
  letters; the shorter key of a pair decides. With mA = keys of A that have a match in B
  and mB the reverse, `fuzzyRaw` = min(1, (mA + mB) / (2·min(|KA|, |KB|))): the exact
  formula with the intersection replaced by the mean of the two directed counts. Matching
  uses a deletion-neighbourhood index (the SymSpell idea, stored as sorted hashes), and
  every candidate is verified with a real edit distance.
- **Chance baseline.** Short words coincide by chance, and with near matches much more so.
  For each language a *pseudo-lexicon* is generated: as many made-up words as the list
  has, drawn letter by letter from the list's own statistics (each letter given the two
  before it). It sounds like the language but means nothing. The baseline b of a pair is
  the same score computed against pseudo-lexicons (A vs pseudo-B and pseudo-A vs B, four
  seeded replicas each), and **`exact`** / **`fuzzy`** = max(0, (raw − b) / (1 − b)).
  Reversing the keys, the obvious alternative, was tried first; it underestimates chance
  because reversed words lose the sound structure (unrelated pairs stayed at 0.02–0.07
  fuzzy, against 0.00–0.03 now).
  No baseline is applied to Han characters compared natively: characters are units of
  meaning, and a generator trained on one- and two-character words just reproduces them.

### Metric C: same-meaning words

Source: the PanLex Swadesh-207 lists. They are a union of many dictionaries and need
cleaning (`src/core/panlex.ts`): entries with digits, symbols or internal capitals
(phonetic codes like `yEi`, `d3`, `%boku`), grammatical notes (`1 sg.`), bracketed
glosses, affix hyphens, leaked HTML and words in the wrong script are removed or
stripped; Latin look-alike letters inside Cyrillic words are repaired; `to eat` style
infinitive particles are dropped; spellings that differ only in case or optional marks
count once. Single words are preferred, phrases of up to three words are the fallback
(Vietnamese, Persian compound verbs). At most three synonyms are kept per concept: where
the language has a frequency list, the most frequent ones, and synonyms the frequency
list has never seen are dropped (that removes most stray entries); otherwise the first
three in PanLex order.

Special cases: the Mandarin list mixes both character sets and is converted into one
Simplified and one Traditional list (OpenCC); the Serbian list is Cyrillic and is
transliterated to Serbian Latin; Japanese and Lao use phonetic lists in translit mode
(see `concepts.json`).

For two languages, over the concepts both have a word for (at least 100, else `null`):

- similarity of a concept = max over the synonym pairs of
  1 − levenshtein(a, b) / max(|a|, |b|), on keys;
- **`raw`** = mean over the shared concepts;
- baseline b = the same mean between words of *different* concepts (concept i against
  concept i ± k for k ∈ {17, 37, 59, 83, 101}), i.e. how alike two random words of these
  languages are;
- **`calibrated`** = max(0, (raw − b) / (1 − b)).

## Known limitations

- **Subtitles are not a balanced corpus.** The word lists come from film and TV
  subtitles, mostly translated from English. Names that survive the noise filter (those
  used in fewer than a quarter of the lists), transliterated names in non-Latin lists and
  English loanwords raise the scores of unrelated pairs a little: expect a floor of about
  0.00–0.02 (`exact`) and 0.00–0.03 (`fuzzy`) rather than exactly 0.
- **Names in non-Latin lists.** A name written in Arabic or Devanagari letters romanises
  differently from its Latin spelling, so it escapes the noise filter and matches only
  other lists in the same script. Hebrew–Persian (0.04 exact, 0.09 fuzzy) and
  Hindi–Telugu (0.07, 0.12) are inflated by this.
- **Filipino–English** (0.09 exact) is real code-switching plus leaked sound descriptions.
- **Romanisation is crude.** any-ascii gives Han characters toneless Mandarin readings,
  also in Japanese and Cantonese; Arabic and Hebrew stay without vowels; Indic scripts
  lose the inherent vowel (नहीं → `nhim`). Consequences: Hindi–Urdu, the same spoken
  language, scores only 0.05 exact; Japanese–Chinese shared *words* score 0.26 exact
  romanised because words written with the same kanji get the same (Chinese) reading,
  while Japanese–Chinese same-meaning words, read from kana, score 0.03; Cantonese–
  Mandarin same-meaning words score 0.71 because both are read as Mandarin.
- **The simplified alphabet is blunt** (`c` is always `k`, diacritics always go):
  Norwegian *ikke* and English *ice* get the same key, and Romanian *văd* matches Swedish
  *vad*. The chance baseline absorbs most of this, not all.
- **Tokenisation.** Thai subtitles are split at spaces, so many "words" are phrases;
  Japanese is split into stems and single characters; Vietnamese into syllables. Their
  word scores are less reliable than the others.
- **Small corpora.** Kazakh, Armenian, Breton, Filipino, Telugu and Tamil lists come from
  under 150 000 running words, so their tails are noisy.
- **PanLex is noisy too.** Phonetic respellings (`yeg` next to `jeg`) and wrong senses
  (`the` listed under *one*) survive cleaning. They enter the baseline as well, so the
  effect on scores is small, but they can show up as odd examples.
- **Persian** has only 121 of 207 concepts in its own script (the rest of the list is
  romanised), Lao has only a transcription.
- **One language per id.** Serbian is treated as Latin-script only; Norwegian `no` is
  Bokmål; Chinese `zh` is Mandarin in Simplified characters.
- **Not covered.** No data at all for 33 country languages (Amharic, Nepali, Somali,
  Pashto, Sinhala, Swiss German, most Bantu languages …). Countries where no listed
  language has concept data: Bhutan, Ethiopia, Greenland, Maldives, Nepal. Additionally
  without word data: Azerbaijan, Cambodia, Faroe Islands, Laos, Mongolia, Myanmar,
  Tajikistan, Turkmenistan, Uzbekistan.
- **Stemming was evaluated and not used.** Snowball stemmers exist for 22 of the 58
  languages. Applied to those, related pairs with stemmers move closer (Norwegian–Swedish
  0.22 → 0.38, Spanish–Italian 0.10 → 0.26), but pairs with a stemmer on one side only
  collapse (Russian–Ukrainian 0.48 → 0.09, Czech–Slovak 0.43 → 0.14), rankings change for
  that reason alone (Galician, which has no stemmer, drops from 1st place to below 10th for
  Spanish), and short stems collide
  (Finnish–Turkish 0.00 → 0.05).

## Credits and licences

- **Word frequencies:** [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by
  Hermit Dave, content licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), generated from the
  [OpenSubtitles 2018](https://opus.nlpl.eu/OpenSubtitles2018.php) corpus (P. Lison and
  J. Tiedemann, 2016, *OpenSubtitles2016: Extracting Large Parallel Corpora from Movie
  and TV Subtitles*, LREC). `public/data/words/` and the word-score matrices are derived
  from it and are shared under the same licence.
- **Swadesh lists:** PanLex Swadesh Corpus, January 2017, edited by Jonathan Pool,
  published by PanLex, a project of The Long Now Foundation;
  [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); obtained from
  [nltk_data](https://github.com/nltk/nltk_data). Suggested citation: David Kamholz,
  Jonathan Pool and Susan M. Colowick (2014). *PanLex: Building a Resource for Panlingual
  Lexical Translation.* Proceedings of the Ninth International Conference on Language
  Resources and Evaluation (LREC), pp. 3145–50.
- **Countries, official languages, territory names and codes:**
  [Unicode CLDR](https://cldr.unicode.org/) 49 via
  [cldr-json](https://github.com/unicode-org/cldr-json). Copyright © Unicode, Inc.; used
  under the [Unicode License v3](https://www.unicode.org/license.txt).
- **Map geometry (for the UI):** [Natural Earth](https://www.naturalearthdata.com/)
  (public domain) via [world-atlas](https://github.com/topojson/world-atlas) (ISC).
- **Typefaces:** [Gentium Book Plus](https://software.sil.org/gentium/) by SIL
  International and [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk)
  by Schibsted, both SIL Open Font License 1.1, via [Fontsource](https://fontsource.org/).
- **Colours:** magma, by Stéfan van der Walt and Nathaniel Smith for matplotlib (CC0),
  as published in [d3-scale-chromatic](https://github.com/d3/d3-scale-chromatic) (ISC).
- **Time zones:** [countries-and-timezones](https://github.com/manuelmhtr/countries-and-timezones)
  (MIT), built from the IANA time zone database (public domain); used at build time to
  write `src/ui/timezones.generated.ts`.
- **Libraries:** [any-ascii](https://github.com/anyascii/anyascii) (ISC) for
  romanisation; [d3-geo](https://github.com/d3/d3-geo),
  [topojson-client](https://github.com/topojson/topojson-client) and
  [topojson-simplify](https://github.com/topojson/topojson-simplify) (ISC) for the map;
  at build time [OpenCC](https://github.com/nk2028/opencc-js)
  (MIT / Apache-2.0) for Simplified ↔ Traditional conversion and
  [fflate](https://github.com/101arrowz/fflate) (MIT) to read the PanLex zip.
