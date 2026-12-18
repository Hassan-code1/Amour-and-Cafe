export interface NavLinkItem {
  to: string;
  label: string;
  shortLabel?: string;
}

export const PRIMARY_NAV_ITEMS: readonly NavLinkItem[] = [
  { to: '/', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/reserve', label: 'Reserve a Table', shortLabel: 'Reserve' },
  { to: '/track', label: 'Track / Cancel', shortLabel: 'Track' },
  { to: '/about', label: 'About' },
  { to: '/hours', label: 'Opening Hours', shortLabel: 'Hours' },
  { to: '/location', label: 'Location & Directions', shortLabel: 'Location' },
  { to: '/contact', label: 'Contact & Visit', shortLabel: 'Visit' },
];

export const POLICY_NAV_ITEMS: readonly NavLinkItem[] = [
  { to: '/policies', label: 'All Policies & Legal' },
  { to: '/policies#privacy', label: 'Privacy Notice' },
  { to: '/policies#reservations', label: 'Reservation Terms' },
  { to: '/policies#allergens', label: 'Allergens & Dietary' },
];
