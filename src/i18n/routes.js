import pagesConfig from '../seo/pages.json';

// Route paths have a single source of truth: src/seo/pages.json.
// Keep the same exported shape/keys so existing consumers do not change.
const ROUTE_KEYS = [
  'home',
  'history',
  'valueProposal',
  'mission',
  'care',
  'longevity',
  'academy',
  'experiences',
  'community',
  'homeCare',
  'nursing',
  'medical',
  'caregiver',
  'postpartum',
  'contacts',
  'pousadas',
  'privacy',
  'terms',
  'testimonials',
];

function routesFor(lang) {
  return ROUTE_KEYS.reduce((routes, key) => {
    const page = pagesConfig.pages.find((item) => item.key === key);
    if (!page || !page[lang]) {
      throw new Error(`Missing ${lang} route for "${key}" in pages.json`);
    }
    routes[key] = page[lang];
    return routes;
  }, {});
}

const routes = {
  pt: routesFor('pt'),
  en: routesFor('en'),
};

export default routes;
