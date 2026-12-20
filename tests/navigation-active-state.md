# Navigation active state

`component/app-sidebar.test.tsx` and `component/bottom-navigation.test.tsx` check that the current
destination is marked for the public path (`/home`) and for the internal path used while pages are
prerendered (`/en/home`, `/vi/home`). Without the second case, a redirect or reload shows no active item
because React does not repair attributes during hydration.

In a production build, open `/home` through the login redirect, then reload it. "Today" must stay active.
