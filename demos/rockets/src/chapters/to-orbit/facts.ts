/**
 * Real-world figures for chapter 12, each with its status and source, as the dossier
 * (docs/research/part-4-to-orbit.md, section 12.8) records them. The page prints a figure
 * only if its status is 'verified', 'derived' or 'model' (`printable`): flipping a status
 * here is all it takes to show one. Figures that are 'recalled' stay hidden.
 *
 * Source keys are the dossier's: S1 Falcon User's Guide (Sept 2021); S3 SpaceX CRS-9 Press
 * Kit (NASA, July 2016); S5 NASA NSSDC Earth Fact Sheet; S6 Saturn V Launch Vehicle Flight
 * Evaluation Report AS-506; S7 Saturn V Flight Manual SA-503; S14 ISS lithograph (not
 * opened).
 */
export type Status = 'verified' | 'derived' | 'model' | 'recalled' | 'unverified';

export interface Fact {
  id: string;
  /** What the figure is. */
  label: string;
  /** The text the page prints where `data-fact="id"` appears. */
  text: string;
  source: string;
  status: Status;
}

export const printable = (fact: Fact): boolean => fact.status === 'verified' || fact.status === 'derived' || fact.status === 'model';

export const FACTS: Fact[] = [
  { id: 'earth-gm', label: "Earth's GM", text: '398,600 km³/s²', source: 'S5', status: 'verified' },
  { id: 'earth-radius', label: "Earth's mean radius", text: '6,371 km', source: 'S5', status: 'verified' },
  { id: 'earth-day', label: 'Sidereal rotation period', text: '23.9345 hours', source: 'S5', status: 'verified' },
  { id: 'pad-speed', label: 'Ground speed at 28.5° N', text: '408 m/s', source: 'derived from S5', status: 'derived' },
  { id: 'equator-speed', label: 'Ground speed at the equator', text: '465 m/s', source: 'derived from S5 (equatorial radius)', status: 'derived' },
  { id: 'crs9-maxq', label: 'CRS-9 max-Q', text: '1:08', source: 'S3 p. 2', status: 'verified' },
  { id: 'crs9-meco', label: 'CRS-9 main engine cut-off', text: '2:21', source: 'S3 p. 2', status: 'verified' },
  { id: 'crs9-sep', label: 'CRS-9 stage separation', text: '2:24', source: 'S3 p. 2', status: 'verified' },
  { id: 'crs9-ses', label: 'CRS-9 second-stage ignition', text: '2:32', source: 'S3 p. 2', status: 'verified' },
  { id: 'crs9-seco', label: 'CRS-9 second engine cut-off', text: '9:02', source: 'S3 p. 2', status: 'verified' },
  { id: 'crs9-dragon', label: 'CRS-9 Dragon separation', text: '9:37', source: 'S3 p. 2', status: 'verified' },
  { id: 'f9-first-stage', label: 'Falcon first-stage powered flight', text: 'about three minutes', source: 'S1 p. 64', status: 'verified' },
  { id: 'f9-inclinations', label: 'Falcon low-orbit inclinations from Florida', text: '28.5° to 55°', source: 'S1 Table 3-1', status: 'verified' },
  { id: 'saturn-turn', label: 'Saturn V pitch program aims at a near zero-lift gravity turn', text: 'near zero-lift gravity-turn', source: 'S7 Sec. II', status: 'verified' },
  { id: 'a11-insertion', label: 'Apollo 11 parking-orbit insertion', text: '11 minutes 49 seconds', source: 'S6 (709.3 s)', status: 'verified' },
  { id: 'a11-orbit', label: 'Apollo 11 parking orbit', text: '186.0 by 183.2 km', source: 'S6 Table 4-5', status: 'verified' },
  { id: 'a11-speed', label: 'Apollo 11 speed at insertion, space-fixed', text: '7,793 m/s', source: 'S6', status: 'verified' },
  { id: 'iss-altitude', label: 'ISS altitude', text: 'about 400 km', source: 'S14 (not opened)', status: 'recalled' },
  { id: 'iss-speed', label: 'ISS speed', text: 'about 17,500 mph', source: 'S14 (not opened)', status: 'recalled' },
];

/** Fill `[data-fact]` elements; remove any whose fact may not be printed (or its `[data-fact-block]`). */
export function fillFacts(facts: Fact[], root: ParentNode = document): void {
  const byId = new Map(facts.map((fact) => [fact.id, fact]));
  for (const element of root.querySelectorAll<HTMLElement>('[data-fact]')) {
    const fact = byId.get(element.dataset.fact ?? '');
    if (!fact) continue;
    if (printable(fact)) element.textContent = fact.text;
    else (element.closest<HTMLElement>('[data-fact-block]') ?? element).remove();
  }
}
