// Every outfit the art script draws, by outfit id. Each module's default
// export is draw(), which draws outfits/<id>.svg.
import * as bluePrincess from './blue-princess.mjs';
import * as dress from './dress.mjs';
import * as cozy from './cozy.mjs';
import * as hoodie from './hoodie.mjs';
import * as pinafore from './pinafore.mjs';
import * as pajamas from './pajamas.mjs';
import * as rainy from './rainy.mjs';
import * as overalls from './overalls.mjs';
import * as cherrySundress from './cherry-sundress.mjs';
import * as tulipSkirt from './tulip-skirt.mjs';

export default {
  'blue-princess': bluePrincess,
  dress,
  cozy,
  hoodie,
  pinafore,
  pajamas,
  rainy,
  overalls,
  'cherry-sundress': cherrySundress,
  'tulip-skirt': tulipSkirt,
};
