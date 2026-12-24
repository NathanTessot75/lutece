import { useMemo, useState } from 'react';

import { PAGES } from '@/features/navigation/Pager';
import { Pages } from '@/features/navigation/Pages';
import { TabBar } from '@/features/navigation/TabBar';
import { TabBarHostContext } from '@/lib/tabBar';
import { NIGHT, useTheme } from '@/lib/theme';

export default function TabsLayout() {
  const phone = useTheme();
  // A dark page asks for the colours of the night, and one that takes the whole
  // screen for no bar at all: as long as it is the page in place.
  const [nightOn, setNightOn] = useState<string | null>(null);
  const [hiddenOn, setHiddenOn] = useState<string | null>(null);
  const host = useMemo(() => ({ setNightOn, setHiddenOn }), []);
  return (
    <TabBarHostContext value={host}>
      <Pages
        tabBar={(props) => {
          const page = props.state.routes[props.state.index].name;
          return page === hiddenOn ? null : (
            <TabBar {...props} theme={page === nightOn ? NIGHT : phone} />
          );
        }}
      >
        {PAGES.map((name) => (
          <Pages.Screen key={name} name={name} />
        ))}
      </Pages>
    </TabBarHostContext>
  );
}
