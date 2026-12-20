// Full navigation spec. Items render only once their stage is built, so there are no dead links.
export const NAV_ITEMS = [
  { label: "Home", href: "/", stage: 1 },
  { label: "Discover", href: "/discover", stage: 4 },
  { label: "Genres", href: "/genres", stage: 4 },
  { label: "Consoles", href: "/consoles", stage: 4 },
  { label: "Best of Year", href: "/years", stage: 4 },
  { label: "Best of Decade", href: "/decades", stage: 4 },
  { label: "Trending", href: "/trending", stage: 3 },
  { label: "Hidden Gems", href: "/hidden-gems", stage: 3 },
  { label: "Surprise Me!", href: "/surprise", stage: 7 },
  { label: "My Recommendations", href: "/my-recommendations", stage: 3 },
  { label: "User Profile", href: "/profile", stage: 7 },
] as const;

export const CURRENT_STAGE = 2;
export const visibleNav = () => NAV_ITEMS.filter((i) => i.stage <= CURRENT_STAGE);
