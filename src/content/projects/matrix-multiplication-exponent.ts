import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'matrix-multiplication-exponent',
  title: 'The Matrix Multiplication Exponent Is Nine Fourths',
  description:
    'An animated slide deck on a 2026 preprint proving that two n×n matrices cannot be multiplied faster than about n^2.25 operations, so the exponent of matrix multiplication is exactly 9/4.',
  tags: ['Slides', 'Computer Science', 'Algorithms', 'Complexity'],
  liveUrl: '/slides/matrix-multiplication-exponent/',
  screenshot: '/projects/matrix-multiplication-exponent/preview.jpg',
  screenshotAlt: 'Title slide: an animated row-times-column matrix product filling in the result',
  paper: {
    title: 'The matrix multiplication exponent is nine fourths',
    citation: 'OpenAI Math Release preprint, 24 November 2026',
    url: 'https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf',
  },
  longDescription: `
A 21-slide walkthrough of
[The matrix multiplication exponent is nine fourths](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf)
(OpenAI Math Release preprint, 24 November 2026). The upper bound of 9/4 was already known;
the paper proves the matching lower bound over every field. For every n ≥ 2, any arithmetic
circuit for n×n matrices needs at least ⌈n^(9/4)/2⌉ multiplications or divisions.

## What the deck covers

- The question, Strassen's seven products, and 57 years of bounds on ω.
- What 9/4 means at concrete sizes, and why counting products is the right measure.
- Why cutting the triangle of wires only proves ω ≥ 2, and the curved tripod geometry that
  gives 9/4.
- The proof by contradiction: if ω were below 9/4, a network that tests lists for repeats
  would become cheaper than a proven floor. Animations show why moving records costs wire
  and why sorting makes batched lookups cheap.
- How the bound passes to every field, with a worked bilinearization example.
- The consequences, and what the Lean formalization checks.

## Read more

- [Euclidean geometry in the asymptotic spectrum of tensors](https://github.com/openai/math/blob/main/preprints/Euclidean-geometry-in-the-asymptotic-spectrum-of-tensors-November-24-2026/paper.pdf),
  the companion paper on prices and wire distances.
- [An upper bound of 9/4 for the matrix multiplication exponent](https://github.com/openai/math/blob/main/preprints/Matrix-Multiplication-Nine-Fourths-October-2-2026/paper.pdf)
  (2 October 2026).
- [The Lean formalization scope](https://github.com/openai/math/blob/main/lean/docs/107.md).

The papers are preprints in [openai/math](https://github.com/openai/math) (Apache-2.0).
  `.trim(),
}

export default project
