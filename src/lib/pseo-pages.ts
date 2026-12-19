// Worked-example pages (static HTML in public/tools/<slug>/). Group A only;
// the 800 VDC rack/PSU group is held until Search Console shows how group A is indexed.
export const pseoHub = '/tools/examples/';
export const pseoSlugs = [
  'llc-loss-100khz-1kw',
  'llc-loss-200khz-1kw',
  'llc-loss-500khz-1kw',
  'llc-loss-1mhz-1kw',
  'llc-gain-q02',
  'llc-gain-q04',
  'llc-gain-q08',
  'llc-capacitive-region-boundary',
  'llc-zvs-boundary-light-load',
  'llc-cr-voltage-stress',
  'buck-48v-to-12v-20a',
  'buck-24v-to-5v-10a',
] as const;
export const pseoPaths = [pseoHub, ...pseoSlugs.map((slug) => `/tools/${slug}/`)];
