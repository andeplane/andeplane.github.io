# Research and writing brief (for every research dossier)

You are researching and drafting part of "To Orbit", a twelve-page interactive series on
how rockets work. Read `demos/rockets/docs/learning-path.md` first: it fixes the audience,
the question each chapter answers, the idea, the misconception it must break, and what the
reader drives in the simulation. Your dossier is the factual and written foundation a
separate designer will build the page from. The designer will not redo your research, so
anything you leave vague stays vague on the page.

## Source rules (the owner's standing rule)

- **Primary sources only.** NASA (NTRS technical reports, SP monographs, Glenn educational
  pages, press kits, mission pages), other agencies (ESA, JAXA, FAA, NOAA), the builders'
  own documents (SpaceX pages and user's guides, Aerojet Rocketdyne / L3Harris, Northrop
  Grumman, Rocket Lab, Blue Origin, ULA data sheets), peer-reviewed papers and conference
  papers (AIAA, IAC) by the people who did the work, and standard reference data (NIST
  Chemistry WebBook, NIST-JANAF, NASA CEA, U.S. Standard Atmosphere 1976).
- **Never Wikipedia**, and never a page whose own source is Wikipedia. Not as a source, not
  as a cross-check you then cite. Avoid enthusiast wikis, forums, content farms and news
  rewrites. A news article is acceptable only for a dated statement by a named official
  where no primary document exists, and must be marked `secondary`.
- A statement by the builder's chief engineer or CEO (for example a post by Elon Musk about
  Raptor chamber pressure) is primary for "the builder says so"; record it as a claim by
  the builder with its date, not as an independent measurement.
- Open the source and read it. Do not cite a URL you have not fetched. If a fetch fails,
  say so and find another source, or mark the fact `unverified`.
- Textbook results (the thrust equation, isentropic flow relations) should cite a primary
  or authoritative derivation that is freely readable: NASA Glenn's pages, NACA Report 1135
  (equations, tables and charts for compressible flow), NASA SP-125 (Huzel and Huang,
  Design of Liquid Propellant Rocket Engines) and the NASA SP-8000 design-criteria
  monographs are all on NTRS.
- Do not copy text from sources. Paraphrase. At most one short quotation (under 15 words)
  per source, and only where the exact words matter.

## Numbers

- Every number gets: value, unit, what exactly it is (sea level or vacuum? which engine
  version? which year?), the source URL, and where in the source (page, table, section).
- Engine figures change between versions. Always name the version and date. Where sources
  disagree, record both and say which you would print and why.
- Mark each fact `verified` (you read it in the source), `derived` (you computed it; show
  the computation) or `unverified` (could not confirm; the page must not print it).
- Give SI first. Add lbf / psi only where the source's own figure is in those units.
- Sanity-check: recompute anything that can be recomputed (thrust from mass flow and Isp,
  Δv from mass ratio, orbital speed from altitude) and report disagreements.

## What to write, per chapter

Write each chapter section in this order:

1. **Core explanation, as draft prose.** The words the page will use, 600 to 1100 words per
   chapter, in the site owner's voice: first person singular where natural ("I"), plain,
   concrete, physically careful, no hype, no rhetorical questions as filler, no "let's dive
   in". Short paragraphs. Build from an everyday picture to the physical statement. Sample
   of the voice: `src/content/blog/tidal-locking-letting-the-moon-lock-itself.md` and
   `src/content/blog/a-radio-you-tune-with-two-metal-plates.md`. Break the prose into the
   sections the page should have, each with a short plain heading. Mark where a simulation
   belongs with `[[SIM: ...]]` and say what the reader should notice in it.
2. **The one equation.** The single equation the chapter earns, in LaTeX, with every symbol
   defined and tied to something the reader can change.
3. **Derivation layer.** A compact, correct derivation for the optional "show the maths"
   section, in LaTeX, with assumptions stated.
4. **Model for the simulation.** The equations, parameter ranges and realistic default
   values the simulation should use, and two or three numeric test cases with expected
   outputs (so the code can be unit-tested against them).
5. **What the model leaves out**, and when that matters.
6. **Prediction prompt.** One question to ask before the first experiment, with three or
   four options, the correct one, and one sentence on why the common wrong answer is
   tempting.
7. **Check-yourself questions.** Three questions that need the idea, with answers and a
   one- or two-sentence explanation each.
8. **Fact table.** Every real-world figure used, in a table: fact, value, unit, context,
   source number, status.
9. **Sources.** Numbered list: author or organisation, title, year, URL, and what you used
   it for.
10. **Open questions.** Anything you could not pin down, and conflicts between sources.

## Output

Write one Markdown file at the path given in your task. Do not create or edit any other
file, do not run git, and do not build anything. When you finish, reply with a short
summary: what is solid, what is shaky, and anything the designer must not print.
