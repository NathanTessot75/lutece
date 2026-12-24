import { DRAWN_PLACES } from '@/features/monuments/drawings';

import { CAPTURED_PLACE } from './pictures';

it('shows a place that has a drawing', () => {
  expect(DRAWN_PLACES).toContain(CAPTURED_PLACE);
});
