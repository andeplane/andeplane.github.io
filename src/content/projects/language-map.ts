import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'language-map',
  title: 'Language Similarity Map',
  description:
    'Pick a language or a country, and the world map is coloured by how similar each country’s language is to it: shared everyday words, look-alike spellings, or the words for 207 basic meanings.',
  tags: ['TypeScript', 'Data Visualization', 'Linguistics', 'Maps', 'Canvas'],
  liveUrl: '/demos/language-map/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/language-map',
  screenshot: '/projects/language-map/preview.png',
  screenshotAlt:
    'World map coloured by similarity to Norwegian Bokmål, beside a ranked list with Danish at 66% and Swedish at 44%',
  longDescription: `
How close is the rest of the world to your language? Pick one (or pick a country) and
every country takes the colour of its closest national language. Tap a country to see the
actual words behind the number, then make that language the new starting point.

## Three ways to measure

**Identical words.** Take the few thousand most common words of two languages, counted in
film and TV subtitles, reduce every word to a simplified alphabet, and count the words
that then look exactly the same, whatever they mean. English *home* and French *homme*
count as one word here.

**Similar words.** The same lists, but a word also counts when the other language has a
word one or two letters away: *family* finds *famille*.

**Same meaning.** For 207 basic meanings (the Swadesh list: water, two, to eat), how
close the two languages' words for the same meaning are spelled. This is the measure
nearest to what linguists call related languages, and it covers 92 languages against 58
for the word lists.

Every score has the share expected by chance removed, so 0% means no more alike than two
unrelated languages and 100% is the language itself. Two script modes: **Romanized**
converts everything to Latin letters so that all languages can be compared; **Own script
only** compares words as written, and countries with a different script are greyed out.

## What it can and cannot tell you

It measures spelling, not understanding. A few things to know before reading too much
into a colour:

- Subtitles are mostly translated from English, and names and borrowed words lift
  unrelated languages a little.
- A country takes its best-scoring national language as listed by Unicode CLDR. India
  counts as Hindi and English, so it lights up for anything close to English.
- Japanese and Chinese look alike on the word measures in Romanized mode only because
  kanji get Chinese readings; on "Same meaning" they are near zero.
- Hindi and Urdu, close to one spoken language, score low because their two scripts
  romanize differently.
- Vietnamese, Urdu and Breton have short word lists; 33 national languages (Amharic,
  Nepali, Somali, most Bantu languages) have no data at all and are hatched on the map.

The page says so where it matters, and "How it works" lists the rules of the simplified
alphabet and the rest of the method.

## Under the hood

Vanilla TypeScript, no framework. The scores are precomputed by a small pipeline in the
repository; the page loads them as JSON and fetches word lists only when you open a
detail. The map is Natural Earth geometry in an Equal Earth projection on a canvas,
drawn at a level of detail that follows the zoom so that panning stays smooth on a phone.
The view lives in the URL, so any map can be shared.

## Data and credits

Word frequency lists: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by
Hermit Dave (CC BY-SA 4.0), built from OpenSubtitles 2018; the derived word lists and
scores are shared under the same licence. Basic-meaning lists: the PanLex Swadesh Corpus
(CC0). Countries and their languages: Unicode CLDR. Map: Natural Earth via world-atlas.
  `.trim(),
}

export default project
