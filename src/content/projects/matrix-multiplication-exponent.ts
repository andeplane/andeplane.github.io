import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'matrix-multiplication-exponent',
  date: '2026-11-30',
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
A 24-slide walkthrough of
[The matrix multiplication exponent is nine fourths](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/paper.pdf)
(OpenAI Math Release preprint, 24 November 2026), written for readers who know what a matrix is
and nothing more. The upper bound of 9/4 was already known; the paper proves the matching lower
bound over every field. For every n ≥ 2, any computation of the product of two n×n matrices
needs at least ⌈n^(9/4)/2⌉ multiplications or divisions.

## What the deck covers

- What the exponent ω means, Strassen's seven products, and 57 years of bounds.
- What a "recipe" (bilinear algorithm) is, drawn product by product, and why reusing a recipe
  on blocks turns its product count into an exponent.
- Why the old counting arguments could only ever prove n², and the paper's picture of matrix
  multiplication as a triangle of shared indices.
- How giving each wire a length (a price) turns the triangle into geometry, and why a
  Y-shaped tripod is where 9/4 comes from.
- The proof by contradiction: if ω were below 9/4, any network could be compressed, and a
  network that checks lists for repeated words would become cheaper than a proven floor.
- How the bound passes to every field, with a worked example, and what follows from it.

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
