export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: string;
  latitude: number;
  longitude: number;
  isSafeHandover: boolean;
  description: string;
}

// Fictional university campus coordinates (centered around 37.4275, -122.1697)
export const CAMPUS_LOCATIONS: CampusLocation[] = [
  {
    id: 'central-library',
    name: 'Central Library & Study Commons',
    shortName: 'Central Library',
    zone: 'Academic Core',
    latitude: 37.4282,
    longitude: -122.1698,
    isSafeHandover: true,
    description: 'Main campus library entrance & 24-hour information desk',
  },
  {
    id: 'student-union',
    name: 'Student Union & Lost-and-Found Desk',
    shortName: 'Student Union',
    zone: 'Central Plaza',
    latitude: 37.4268,
    longitude: -122.1705,
    isSafeHandover: true,
    description: 'Official Campus Lost & Found Desk (Room 104, staffed 8AM–8PM)',
  },
  {
    id: 'engineering-quad',
    name: 'Engineering & CS Building',
    shortName: 'Engineering Bldg',
    zone: 'North Campus',
    latitude: 37.4295,
    longitude: -122.1715,
    isSafeHandover: false,
    description: 'Computer Science labs, lecture halls, and atrium',
  },
  {
    id: 'science-hall',
    name: 'Science & Research Hall',
    shortName: 'Science Hall',
    zone: 'North Campus',
    latitude: 37.4291,
    longitude: -122.1682,
    isSafeHandover: false,
    description: 'Chemistry & Biology wing and courtyard benches',
  },
  {
    id: 'campus-cafe',
    name: 'Commons Dining & Campus Café',
    shortName: 'Campus Café',
    zone: 'Central Plaza',
    latitude: 37.4262,
    longitude: -122.1691,
    isSafeHandover: true,
    description: 'High-visibility café seating area near security kiosk',
  },
  {
    id: 'athletics-center',
    name: 'Recreation & Athletics Center',
    shortName: 'Athletics Center',
    zone: 'West Campus',
    latitude: 37.4271,
    longitude: -122.1738,
    isSafeHandover: false,
    description: 'Gymnasium, locker rooms, and turf field entrance',
  },
  {
    id: 'north-dorms',
    name: 'North Residence Halls',
    shortName: 'North Dorms',
    zone: 'Residential',
    latitude: 37.4304,
    longitude: -122.1702,
    isSafeHandover: false,
    description: 'Residence hall courtyard and bike racks',
  },
  {
    id: 'security-office',
    name: 'Campus Safety & Security Office',
    shortName: 'Security Office',
    zone: 'Main Gate',
    latitude: 37.4255,
    longitude: -122.1712,
    isSafeHandover: true,
    description: '24/7 Campus Safety headquarters — recommended for high-value & ID handovers',
  },
  {
    id: 'auditorium',
    name: 'Memorial Auditorium',
    shortName: 'Auditorium',
    zone: 'East Campus',
    latitude: 37.4276,
    longitude: -122.1669,
    isSafeHandover: false,
    description: 'Main lecture auditorium and foyer',
  },
];

export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets and purses',
  'ID cards',
  'Books',
  'Bags',
  'Keys',
  'Accessories',
  'Other',
] as const;

export const SENSITIVE_CATEGORIES = new Set([
  'Wallets and purses',
  'ID cards',
  'Electronics',
]);

export function findLocationByName(name: string): CampusLocation | undefined {
  const lower = name.toLowerCase();
  return CAMPUS_LOCATIONS.find(
    (loc) =>
      loc.name.toLowerCase() === lower ||
      loc.shortName.toLowerCase() === lower ||
      loc.name.toLowerCase().includes(lower) ||
      lower.includes(loc.shortName.toLowerCase())
  );
}

export function suggestSafeHandoverLocation(category: string): string {
  if (SENSITIVE_CATEGORIES.has(category)) {
    return 'Campus Safety & Security Office (24/7 Main Gate)';
  }
  return 'Student Union & Lost-and-Found Desk (Room 104)';
}
