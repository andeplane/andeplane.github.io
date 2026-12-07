import type { LanguageSimilarityStatistic } from '../types.ts';

/** Built by `npm run fetch-data` and `npm run build-data`; the method is in the README. */
export const languageSimilarity: LanguageSimilarityStatistic = {
  id: 'language-similarity',
  kind: 'language-similarity',
  title: 'Language similarity',
  question: 'How close is the world to your language?',
  hook: 'Pick a language and see who shares its words.',
  category: 'language-culture',
  tags: ['language', 'words', 'vocabulary', 'spelling', 'linguistics', 'swadesh', 'cognates'],
  period: 'Word lists from subtitles up to 2018; basic-meaning lists as of 2017',
  added: '2026-12-06',
  sources: [
    {
      publisher: 'Hermit Dave',
      shortName: 'FrequencyWords',
      dataset: 'FrequencyWords: word frequency lists for 58 languages, built from the OpenSubtitles 2018 corpus (P. Lison and J. Tiedemann, 2016)',
      url: 'https://github.com/hermitdave/FrequencyWords',
      licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
      retrieved: '2026-12-06',
      citation:
        'Hermit Dave, FrequencyWords (2018 lists). Corpus: P. Lison and J. Tiedemann (2016), OpenSubtitles2016: Extracting Large Parallel Corpora from Movie and TV Subtitles, LREC 2016.',
      processing:
        'Each list is cut to the common words, cleaned of untranslated English, names and noise, and reduced to a simplified alphabet; the scores are the shares of words two lists have in common, with the share expected by chance removed. The word lists and word scores on this page are derived from it and are shared under the same licence, CC BY-SA 4.0.',
    },
    {
      publisher: 'PanLex, a project of The Long Now Foundation',
      shortName: 'PanLex Swadesh Corpus',
      dataset: 'PanLex Swadesh Corpus, January 2017, edited by Jonathan Pool: words for 207 basic meanings',
      url: 'https://panlex.org/',
      licence: { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
      retrievedVia: { name: 'nltk_data on GitHub', url: 'https://github.com/nltk/nltk_data', what: 'An unchanged copy of the corpus.' },
      retrieved: '2026-12-06',
      citation:
        'David Kamholz, Jonathan Pool and Susan M. Colowick (2014). PanLex: Building a Resource for Panlingual Lexical Translation. Proceedings of LREC 2014, pp. 3145–50.',
      processing:
        'The lists are cleaned of phonetic codes, notes and words in the wrong script, at most three words are kept per meaning, and the score is how alike the spellings for the same meaning are, with chance removed.',
    },
    {
      publisher: 'Unicode, Inc.',
      shortName: 'Unicode CLDR 49',
      dataset: 'Unicode CLDR 49, territory information: the official and de facto official languages of each country',
      url: 'https://cldr.unicode.org/',
      licence: { name: 'Unicode License v3', url: 'https://www.unicode.org/license.txt' },
      retrievedVia: {
        name: 'cldr-json, Unicode’s own JSON edition of CLDR, on GitHub',
        url: 'https://github.com/unicode-org/cldr-json',
        what: 'The same data as CLDR’s XML, converted to JSON by Unicode.',
      },
      retrieved: '2026-12-06',
      citation: 'Unicode CLDR Project, CLDR 49. © Unicode, Inc.',
      processing:
        'A country is given the languages CLDR marks official or de facto official nationwide, and takes the colour of the one that scores best.',
    },
  ],
  coverage:
    '92 languages have a score on at least one measure (58 have word lists). 33 national languages have no data, among them Amharic, Nepali, Somali, Pashto, Sinhala, Swiss German and most Bantu languages; countries where every national language is one of those are hatched.',
  caveats: [
    'It measures spelling, not understanding. Two languages can share many look-alike words and still not be understood by each other’s speakers.',
    'Subtitles are not everyday speech: most were translated from English, and names and borrowed words lift unrelated languages a little. Expect 0–3% where the honest answer is zero.',
    'A country takes its best-scoring national language as listed by Unicode CLDR. Regional languages are not included, and the list is CLDR’s, not a statement about any country.',
    'Scripts are converted to Latin letters crudely, which hides some real kinships (Hindi and Urdu) and invents others (Japanese and Chinese on the word measures). “How it works” below has the details.',
  ],
};
