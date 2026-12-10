/**
 * The series: every chapter, in reading order. This is the one place a chapter is
 * declared. The page shell (title block, navigation, the index trajectory) is generated
 * from it at build time (see `shell/partials.ts`), and the progress and usage code read
 * it at run time.
 *
 * The plan behind the order is in `docs/learning-path.md`.
 */

export interface Part {
  /** Roman numeral shown on the page. */
  numeral: string;
  title: string;
  /** One line under the part title on the index page. */
  blurb: string;
}

export interface Chapter {
  /** Folder name and the id used in addresses, progress and usage events. */
  slug: string;
  /** Index into PARTS. */
  part: number;
  /** Short name for navigation ("Thrust"). */
  name: string;
  /** The page title: the question the chapter answers. */
  question: string;
  /** One or two sentences under the title, and the page's description for search engines. */
  lede: string;
  /** What the reader drives, for the index page. */
  drive: string;
}

export const SERIES_TITLE = 'To Orbit';
export const SERIES_SUBTITLE = 'How rockets work, from first principles to orbit';
export const SERIES_PATH = '/demos/rockets/';

export const PARTS: Part[] = [
  { numeral: 'I', title: 'Why a rocket moves', blurb: 'Two numbers decide everything: how hard it pushes, and how fast the exhaust leaves.' },
  { numeral: 'II', title: 'Building an engine', blurb: 'Every part exists to raise pressure, survive heat, or do it again tomorrow.' },
  { numeral: 'III', title: 'Other ways to push', blurb: 'Different answers to the same two numbers.' },
  { numeral: 'IV', title: 'Getting to orbit', blurb: 'Put the engine under a vehicle and fly it.' },
];

export const CHAPTERS: Chapter[] = [
  {
    slug: 'thrust',
    part: 0,
    name: 'Thrust',
    question: 'How do you push when there is nothing to push against?',
    lede: 'A rocket does not push on the air or the ground. It throws part of itself backward, and that is the whole trick.',
    drive: 'A cart in empty space that throws mass away. Watch the momentum books balance.',
  },
  {
    slug: 'rocket-equation',
    part: 0,
    name: 'The rocket equation',
    question: 'Why is a rocket almost all propellant?',
    lede: 'The propellant you burn last had to be carried by the propellant you burned first. That makes speed exponentially expensive.',
    drive: 'Fill a rocket and see how fast the tank grows when you ask for a little more speed.',
  },
  {
    slug: 'combustion',
    part: 0,
    name: 'Combustion',
    question: 'Where does the exhaust speed come from?',
    lede: 'Burning turns chemical energy into fast, random molecular motion. Hot, light molecules are the fast ones.',
    drive: 'A box of gas you can heat, and three propellants burned side by side.',
  },
  {
    slug: 'nozzle',
    part: 0,
    name: 'The nozzle',
    question: 'Why is the nozzle shaped like a bell?',
    lede: 'A nozzle turns random motion into motion in one direction. To go faster than sound, the pipe has to get wider.',
    drive: 'Shape a nozzle and take it from sea level to vacuum.',
  },
  {
    slug: 'pumps',
    part: 1,
    name: 'Pumps',
    question: 'How do you force propellant into a chamber at hundreds of atmospheres?',
    lede: 'High chamber pressure makes a small, efficient engine. No tank can hold it, so the engine needs pumps with the power of a small power station.',
    drive: 'Raise the chamber pressure and count the car engines it takes to feed it.',
  },
  {
    slug: 'cycles',
    part: 1,
    name: 'Engine cycles',
    question: 'Where does the power for the pumps come from?',
    lede: 'Every engine cycle is an answer to one question: what drives the turbine, and where does that gas go afterwards?',
    drive: 'A plumbing diagram that runs. Switch cycles and follow the fuel and the oxygen.',
  },
  {
    slug: 'cooling',
    part: 1,
    name: 'Cooling',
    question: "Why doesn't the engine melt?",
    lede: 'The gas inside is hotter than the melting point of every wall around it. The wall survives because it is being cooled faster than it is being heated.',
    drive: 'A slice of chamber wall with the fire on one side and the coolant on the other.',
  },
  {
    slug: 'spacex-engines',
    part: 1,
    name: 'SpaceX engines',
    question: 'What makes Merlin and Raptor what they are?',
    lede: 'Two engines, two sets of answers to the same problems: kerosene and a simple cycle, or methane and the hardest cycle there is.',
    drive: 'Engines side by side on the same axes, from sea level to vacuum.',
  },
  {
    slug: 'solid-boosters',
    part: 2,
    name: 'Solid boosters',
    question: 'How does a rocket with no pumps and no valves work?',
    lede: 'A solid motor burns from its surface inward, so the shape cut into the propellant is the throttle program, decided at the factory.',
    drive: 'Cut a shape into the grain, light it, and watch the thrust curve draw itself.',
  },
  {
    slug: 'space-engines',
    part: 2,
    name: 'Engines for space',
    question: 'What changes when the engine only ever runs in vacuum?',
    lede: 'Huge nozzles, engines that must light every time, and ion engines that push like a sheet of paper and still win.',
    drive: 'One trip, flown with a chemical engine and with an ion engine.',
  },
  {
    slug: 'staging',
    part: 3,
    name: 'Staging',
    question: 'Why do rockets drop pieces of themselves?',
    lede: 'An empty tank is dead weight. Dropping it is the only way around the rocket equation that anyone has made work.',
    drive: 'Build a two-stage rocket and see what gravity and air take from it.',
  },
  {
    slug: 'to-orbit',
    part: 3,
    name: 'To orbit',
    question: 'What does it take to stay up?',
    lede: 'Orbit is not about height. It is about going sideways so fast that you keep missing the ground.',
    drive: 'Launch. Choose when to tip over. Reach orbit, or see why you fell back.',
  },
];

export function chapterIndex(slug: string): number {
  return CHAPTERS.findIndex((chapter) => chapter.slug === slug);
}

/** Address of a chapter, or of the index page when `slug` is null. `base` ends in '/'. */
export function chapterHref(base: string, slug: string | null): string {
  return slug === null ? base : `${base}${slug}/`;
}
