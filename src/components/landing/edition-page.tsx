// One marketing page per edition: scroll story, Inside Restos snapshots, pricing, (restaurant) features, closing CTA.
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
      <main>
        <Story edition={edition} />
        <Snapshots edition={edition} />
        <Editions focus={edition} />
        {edition === "restaurant" && <RestaurantBento />}
        <ClosingCta />
      </main>
      <SiteFooter />
    </div>
  );
}
