import type { ProjectMeta } from '@/types'

const project: ProjectMeta = {
  slug: 'world-statistics',
  date: '2026-12-07',
  title: 'World Statistics',
  description:
    'The world, one map at a time. Pick a statistic and see where every country stands, yours included: population, life expectancy, median age and fertility from the UN, income per person, unemployment, remittances, how unequally it is shared and poverty, CO₂ emissions, where electricity comes from and who has it, house price changes, road deaths, child mortality, maternal deaths, health spending, tobacco, forest, immigrants, university degrees, women in parliament, how many people are online, how close each country’s language is to yours, and more to come. Every map names its source.',
  tags: ['TypeScript', 'Data Visualization', 'Maps', 'Statistics', 'Canvas'],
  liveUrl: '/demos/world-statistics/',
  repoUrl: 'https://github.com/andeplane/andeplane.github.io/tree/main/demos/world-statistics',
  screenshot: '/projects/world-statistics/preview.png',
  screenshotAlt:
    'Dark gallery page titled “The world, one map at a time” with two glowing world maps: life expectancy and language similarity',
  longDescription: `
An atlas of statistics on one world map. The front page is a gallery: every statistic is
a small map drawn from its real numbers. Open one and it grows into the full map, which
tells you in words where your own country stands (worked out on your device from the
browser's time zone), ranks every country, and lets you tap any of them for its figure,
its place and its neighbours in the ranking. Any view can be sent as a link or saved as a
picture, and every statistic carries its source: who published it, which edition, under
which licence, when it was fetched and what was done to the numbers.

## The maps so far

**Population.** How many people live in each country, and how crowded is it? The UN's
World Population Prospects 2024 for 1 July 2025, for 237 countries and areas: from 501 people
in the Holy See to 1.46 billion in India, or from under one person per square kilometre in
Greenland to over 25,000 in Monaco. It is a projection made in 2024, and where national
offices count differently, as in the United States and Germany, the page says so.

**Unemployment.** How many people who want a job cannot find one? The International Labour
Organization's modelled estimates for 2024, for everyone, for women or for men, in 181
countries and areas: from 0.1% in Qatar to 35% in Eswatini. A low figure does not mean good
jobs where few can afford to be without any work, and the page says so.

**Maternal deaths.** How many women die from pregnancy and childbirth? The UN inter-agency
estimates for 2023, per 100,000 live births, for 194 countries and areas: 1 in Norway and
Belarus, 993 in Nigeria. They come from a model with wide margins, and national counts
differ; the page says so.

**Health spending.** How much does each country spend on health care? The World Health
Organization's Global Health Expenditure Database for 2023, per person in dollars adjusted
for prices or as a share of GDP, for 193 countries and areas: from $28 per person in Sudan to
$13,473 in the United States.

**Remittances.** How much money do migrants send home? The World Bank's figures for 2024
(2022 or 2023 for a few), as a share of GDP or in dollars, for 175 countries and areas: 47% of
GDP in Tajikistan, $138 billion to India. Money carried home by hand is not counted, and the
pay of people who work across a border is, which is why France receives billions; the page
says so.

**Life expectancy.** How long do people live? Life expectancy at birth in 2025 for 236
countries and areas, for both sexes combined, for women and for men. The figures are the
medium projection of the United Nations' World Population Prospects 2024, so they are a
projection, not a measurement, and the page says so.

**CO₂ emissions.** How much CO₂ does each country emit? Fossil carbon dioxide emitted
within each country in 2025, per person or in total, for all sources together or for
coal, oil, gas, cement and gas flaring alone. The figures are the Global Carbon Project's
first estimate for 2025 from the Global Carbon Budget 2026, and the figures per person
divide them by the UN's population estimate. International aviation and shipping belong
to no country, so the world figure is larger than the sum of the countries.

**Electricity generation.** Where does each country's electricity come from? Ember's
Yearly Electricity Data for the latest year (2024 for most of 208 countries and areas): the
share of renewables, low-carbon sources or fossil fuels, or of a single source such as coal,
gas, nuclear, hydro, wind, solar or bioenergy, each also per person or in terawatt-hours.

**Access to electricity.** How many people have electricity? The share of each country's
people with electricity at home in 2024, for the whole country, for towns and cities or for
the countryside, for 214 countries and territories, from the World Bank's Global
Electrification Database (SDG 7.1.1). Access means a connection or a solar home system, not
a reliable supply, and many figures are modelled between household surveys; the page says so.

**Median age.** How old are the people of each country? The age that splits each country's
population into a younger and an older half, on 1 July 2024, for 237 countries and areas,
from the UN's World Population Prospects 2024. By the UN's definition the figures run about
a year below what national statistics offices report, the same for every country, and the
page says so.

**Fertility rate.** How many children are women having? The total fertility rate in 2023,
the last year of the UN's estimates in World Population Prospects 2024, for 237 countries and
areas: from under one child per woman in Macao, Hong Kong and South Korea to six in Somalia,
Chad and Niger. It is a snapshot of one year's births, not the number of children women end
up with, and it is the UN's harmonised estimate, which in some countries differs from the
national figure; the page says so.

**House price changes.** How much have house prices changed since 2010, after inflation?
Residential property prices to the end of 2025, since 2010 or over one year, adjusted for
inflation or not, from the Bank for International Settlements' series compiled from national
central banks and statistics offices. Only 57 countries publish such an index, and an index
shows change within a country, not what a home costs, so the map shows changes, not prices.

**Income per person.** What is the average income per person? Gross national income per
person in the latest year (2024 for nearly all of 197 countries and territories), adjusted
for what money buys in each country, from the World Bank's World Development Indicators;
also as economic output per person, or in US dollars at exchange rates. These are averages,
which say nothing about how income is shared, and the page says so.

**Road traffic deaths.** How many people die on the roads? Estimated deaths in road crashes
per 100,000 people in 2019 for 182 countries, from the World Health Organization's Global
Health Estimates. They are model estimates that correct for deaths that go unreported, so
in many countries they are higher than police counts, and the page says so.

**Child mortality.** How many children die before the age of five? The chance that a
newborn dies before its fifth birthday, or in its first year, per 1,000 babies born, for
196 countries and areas in 2024. The figures are the estimates of the UN Inter-agency Group
for Child Mortality Estimation, the official series for the Sustainable Development Goals,
read from the World Bank's World Development Indicators. Where deaths are not fully
registered they rest on surveys and a statistical model, and the page says so.

**Internet access.** How many people use the internet? The share of each country's people
who used the internet in the last three months, for 188 countries and areas, in 2024 for
most. The figures are the International Telecommunication Union's, read from the World
Bank's World Development Indicators. Many of them are the ITU's estimates, not survey
results, and they count people who went online, not how good or affordable the connection
is; the page says so.

**Immigrants.** How many people were born in another country? The share of each country's
people who live in a country other than the one they were born in, or their number, in
mid-2024, for 214 countries and areas: from under 0.1% in Cuba to 77% in Qatar. The figures are the
UN Population Division's; some countries count foreign citizens instead of people born
abroad, and the page says so.

**Women in parliament.** How many members of parliament are women? The share of seats held
by women in the only or lower chamber of 184 national parliaments in 2025, from the
Inter-Parliamentary Union: none in Oman, Tuvalu and Yemen, 64% in Rwanda. It counts seats,
not influence, and the page says so.

**Tobacco use.** How many adults use tobacco? The World Health Organization's estimates for
2024, smoked and smokeless, in 166 countries and areas, for everyone, for women or for men.
In Indonesia 59% of men use tobacco and 3% of women. They come from a model fitted to
surveys, and Norway's own survey measures snus differently; the page says so.

**Forest.** How much of the land is forest? The share of land under forest in 213 countries
and areas, or how much the forest has grown or shrunk since 2000, from the FAO's Global
Forest Resources Assessment 2025. Planted forest counts as much as natural forest, so a gain
can hide a loss, and the page says so.

**University degrees.** How many adults have a university degree? The share of people aged 25
and over with at least a bachelor's degree, in 183 countries and areas in the latest year from 2015 on,
for everyone, for women or for men, from the UNESCO Institute for Statistics. Shorter
programmes are not counted and countries sort their qualifications differently; the page
says so.

**Language similarity.** How close is the world to your language? Pick a language and
every country takes the colour of its closest national language, by three measures:
identical everyday words, look-alike words, and the words for 207 basic meanings. Tap a
country to see the actual words behind the number. This map was the first one here, and
the old Language Similarity Map address still leads to it. It measures spelling, not
understanding, and the page lists what to keep in mind.

More statistics are added over time. They are sorted into categories (health, people,
language and culture, economy, environment and energy, technology, education, society),
and a statistic can have filters, such as the one for sex on life expectancy or for fuel
and measure on CO₂ emissions.

## Under the hood

Vanilla TypeScript, no framework. Each statistic is an entry in a registry with its
numbers in a small file that is fetched only when the map is opened; a test suite checks
every entry and every file (a source and a licence, known country codes, plausible
values, stated coverage) before a new statistic can be merged. The map is Natural Earth
geometry in an Equal Earth projection on a canvas, drawn at a level of detail that
follows the zoom, and coloured with the magma scale in six classes whose real boundaries
are in the legend. The view lives in the URL, so any map can be shared. Like the rest of
this site, the page records anonymous usage statistics with Mixpanel.

## Data and credits

Life expectancy: United Nations, Department of Economic and Social Affairs, Population
Division, [World Population Prospects 2024](https://population.un.org/wpp/) (CC BY 3.0
IGO), read from the wpp2024 R package. CO₂ emissions: Global Carbon Project,
[Global Carbon Budget 2026](https://globalcarbonbudget.org/carbonbudget/) (CC BY 4.0),
with UN World Population Prospects 2024 for the figures per person, retrieved via Our
World in Data. Electricity generation: [Ember](https://ember-energy.org/data/yearly-electricity-data/)
(CC BY 4.0). Median age and fertility rate: UN World Population Prospects 2024. House price changes: Bank for
International Settlements, selected residential property prices. Road traffic deaths: WHO
Global Health Estimates 2019 (CC BY 4.0), via the World Bank. Internet access: International
Telecommunication Union, individuals using the Internet (SDG 17.8.1), via the World Bank's
World Development Indicators (labelled CC BY 4.0 by the World Bank). Income per person: World Bank,
[World Development Indicators](https://data.worldbank.org/indicator/NY.GNP.PCAP.PP.CD)
(CC BY 4.0). Child mortality: UN Inter-agency Group for Child Mortality Estimation
([childmortality.org](https://childmortality.org/)), via the World Bank's World Development
Indicators (labelled CC BY 4.0 by the World Bank). Income inequality and poverty: World Bank,
[Poverty and Inequality Platform](https://pip.worldbank.org/) (CC BY 4.0). Access to electricity: World Bank,
Global Electrification Database (SDG 7.1.1),
in the [World Development Indicators](https://data.worldbank.org/indicator/EG.ELC.ACCS.ZS)
(CC BY 4.0). Via the World Bank's World Development Indicators, which label them CC BY 4.0:
immigrants, UN Population Division,
[International Migrant Stock 2024](https://www.un.org/development/desa/pd/content/international-migrant-stock);
women in parliament, [Inter-Parliamentary Union](https://data.ipu.org/women-ranking/);
tobacco use, [World Health Organization](https://www.who.int/publications/i/item/9789240116276);
forest, FAO, [FAOSTAT](https://www.fao.org/faostat/en/#data/RL) (Global Forest Resources
Assessment 2025); university degrees,
[UNESCO Institute for Statistics](https://databrowser.uis.unesco.org/) (the IPU's own licence,
CC BY-NC-SA 4.0, and the UIS's, CC BY-SA 4.0, are named on their maps); unemployment, International
Labour Organization, [ILO modelled estimates](https://ilostat.ilo.org/methods/concepts-and-definitions/ilo-modelled-estimates/)
(CC BY 4.0); maternal deaths, UN Maternal Mortality Estimation Inter-Agency Group,
[Trends in maternal mortality 2000 to 2023](https://www.who.int/publications/i/item/9789240108462);
health spending, World Health Organization,
[Global Health Expenditure Database](https://apps.who.int/nha/database). Remittances: World
Bank, [World Development Indicators](https://data.worldbank.org/indicator/BX.TRF.PWKR.DT.GD.ZS)
(CC BY 4.0). Population: UN World Population Prospects 2024 (CC BY 3.0 IGO). Language similarity:
[FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave (CC BY-SA
4.0), built from OpenSubtitles 2018, with the derived word lists and scores shared under
the same licence; the PanLex Swadesh Corpus (CC0); and Unicode CLDR for the languages of
each country. Map: Natural Earth via world-atlas.
  `.trim(),
}

export default project
