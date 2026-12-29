// One marketing page per edition: scroll story, Inside Restos snapshots, pricing, restaurant features (the way up on the tea shop page), closing CTA.
import { Story } from "./story";
import { Editions } from "./editions";
import { Snapshots } from "./snapshots";
import { RestaurantBento } from "./restaurant-bento";
import { ClosingCta, SiteFooter, SiteHeader } from "./site-chrome";
import { RememberEdition } from "./remember-edition";
import type { Edition } from "./story-content";

export function EditionPage({ edition }: { edition: Edition }) {
  return (
    <div className="landing bg-paper text-charcoal selection:bg-forest selection:text-paper">
      <RememberEdition edition={edition} />
      <SiteHeader edition={edition} />
      <main id="main" tabIndex={-1} className="outline-none">
        <Story edition={edition} />
        <Snapshots edition={edition} />
        <Editions focus={edition} />
        <RestaurantBento edition={edition} />
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  );
}
