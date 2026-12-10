/**
 * What the atlas knows about countries beyond `public/data/countries.json` (the table of
 * codes and names shared by all statistics, built from Unicode CLDR).
 */

/** `countries.json`, as far as the atlas uses it. */
export interface AtlasCountry {
  /** English name. */
  readonly name: string;
  /** ISO 3166-1 numeric code as three characters: the id of the map shapes. */
  readonly numeric: string | null;
}

export type AtlasCountries = Readonly<Record<string, AtlasCountry>>;

/**
 * The 193 member states of the United Nations (ISO 3166-1 alpha-2), as of 2026. It is the
 * yardstick for coverage: "all 193 UN member states and 43 other areas" says more than
 * "236 areas", and a statistic that misses many members has to say so. Being or not being
 * on this list says nothing else about a place on the map.
 */
export const UN_MEMBERS: readonly string[] = (
  // Africa (54)
  'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW ' +
  // Asia (47)
  'AF AM AZ BH BD BT BN KH CN CY GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PH QA SA SG KR LK SY TJ TH TL TR TM AE UZ VN YE ' +
  // Europe (43)
  'AL AD AT BY BE BA BG HR CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB ' +
  // The Americas (35)
  'AG AR BS BB BZ BO BR CA CL CO CR CU DM DO EC SV GD GT GY HT HN JM MX NI PA PY PE KN LC VC SR TT US UY VE ' +
  // Oceania (14)
  'AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU'
).split(' ');

const MEMBERS = new Set(UN_MEMBERS);

export function isUnMember(code: string): boolean {
  return MEMBERS.has(code);
}

export interface Coverage {
  /** Countries and areas with a value. */
  readonly total: number;
  /** UN member states with a value, of 193. */
  readonly members: number;
  /** UN member states without one. */
  readonly missingMembers: readonly string[];
  /** Share of the UN member states with a value, 0…1. */
  readonly memberShare: number;
}

export function coverageOf(codes: Iterable<string>): Coverage {
  const have = new Set(codes);
  const missingMembers = UN_MEMBERS.filter((code) => !have.has(code));
  const members = UN_MEMBERS.length - missingMembers.length;
  return { total: have.size, members, missingMembers, memberShare: members / UN_MEMBERS.length };
}

/** "236 countries and areas: all 193 UN member states and 43 others." */
export function coverageSentence(coverage: Coverage): string {
  const others = coverage.total - coverage.members;
  const members =
    coverage.members === UN_MEMBERS.length
      ? `all ${UN_MEMBERS.length} UN member states`
      : `${coverage.members} of the ${UN_MEMBERS.length} UN member states`;
  const rest = others > 0 ? ` and ${others} other${others === 1 ? '' : 's'}` : '';
  return `${coverage.total} countries and areas: ${members}${rest}.`;
}
