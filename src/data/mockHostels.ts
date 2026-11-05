export type HostelCategory = 'all' | 'student' | 'backpacker' | 'female_only' | 'private' | 'coworking';

export type HostelAmenity =
  | 'wifi'
  | 'ac'
  | 'laundry'
  | 'mess'
  | 'power_backup'
  | 'gym'
  | 'cctv'
  | 'study_lounge'
  | 'geyser'
  | 'curfew_app'
  | 'balcony';

export interface RoomOption {
  type: string;
  price: number;
  availableBeds: number;
}

export interface Hostel {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  distanceToCampus: string;
  rating: number;
  reviewCount: number;
  startingPrice: number; // in INR
  priceUnit: 'month' | 'night';
  images: string[];
  badges: ('verified' | 'top_rated' | 'female_only' | 'student_popular' | 'zero_brokerage')[];
  category: HostelCategory;
  amenities: HostelAmenity[];
  featured: boolean;
  description: string;
  availableBeds: number;
  curfew: string;
  messInfo: string;
  electricity: string;
  auditDate: string;
  wardenContact: string;
  roomOptions: RoomOption[];
}

export const CATEGORIES: { id: HostelCategory; label: string; count: number }[] = [
  { id: 'all', label: 'All Stays', count: 6 },
  { id: 'student', label: 'Student Hostels (Campus-adjacent)', count: 2 },
  { id: 'backpacker', label: 'Backpacker Hubs', count: 2 },
  { id: 'female_only', label: 'Girls-Only Residencies', count: 1 },
  { id: 'private', label: 'Private Studio PGs', count: 1 },
  { id: 'coworking', label: 'Co-Working & Tech Stays', count: 1 },
];

export const MOCK_HOSTELS: Hostel[] = [
  {
    id: 'hostel-01',
    name: 'North Campus Scholar Den',
    slug: 'north-campus-scholar-den',
    city: 'Delhi',
    area: 'Kamla Nagar, North Campus',
    distanceToCampus: '350m to Vishwavidyalaya Metro · 4 mins walk to SRCC & Hansraj',
    rating: 4.9,
    reviewCount: 312,
    startingPrice: 8500,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated', 'student_popular', 'zero_brokerage'],
    category: 'student',
    amenities: ['wifi', 'ac', 'laundry', 'mess', 'power_backup', 'cctv', 'study_lounge', 'geyser'],
    featured: true,
    description: 'Purpose-built student residency with sound-isolated study wings, 4-time homestyle meals, biometric entry, and high-speed fiber at each desk.',
    availableBeds: 4,
    curfew: '10:30 PM (Biometric late pass via app)',
    messInfo: 'Breakfast, Lunch, Evening Chai & Dinner included (Sunday Special Biryani/Paneer)',
    electricity: 'Sub-metered at government domestic tariff (₹8/unit)',
    auditDate: 'Oct 28, 2026',
    wardenContact: 'Mr. Rakesh Sharma (On-site 24x7)',
    roomOptions: [
      { type: '3-Sharing Non-AC', price: 8500, availableBeds: 2 },
      { type: '2-Sharing with AC', price: 11000, availableBeds: 1 },
      { type: 'Private Single with Balcony', price: 16500, availableBeds: 1 },
    ],
  },
  {
    id: 'hostel-02',
    name: 'Koramangala Nomad Social',
    slug: 'koramangala-nomad-social',
    city: 'Bengaluru',
    area: '4th Block, Koramangala',
    distanceToCampus: '400m to Sony World Signal · 2 mins to 80 Feet Road cafes',
    rating: 4.8,
    reviewCount: 420,
    startingPrice: 750,
    priceUnit: 'night',
    images: [
      'https://images.unsplash.com/photo-1520277739336-7bf67edfa768?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated', 'zero_brokerage'],
    category: 'backpacker',
    amenities: ['wifi', 'ac', 'laundry', 'power_backup', 'study_lounge', 'geyser'],
    featured: true,
    description: 'Vibrant backpacker and tech nomad hub featuring ergonomic standing desks, rooftop chai & movie sessions, personal bunk curtains, and 300 Mbps mesh wifi.',
    availableBeds: 8,
    curfew: 'No curfew · 24x7 keycard entry',
    messInfo: 'Complimentary South Indian breakfast (Idli/Dosa & filter coffee); common cafe kitchen available',
    electricity: 'Included in daily tariff',
    auditDate: 'Nov 02, 2026',
    wardenContact: 'Front Desk Host: Arjun Nair (24x7)',
    roomOptions: [
      { type: '6-Bed Mixed Dorm Bunk', price: 750, availableBeds: 5 },
      { type: '4-Bed Female Dorm Bunk', price: 850, availableBeds: 2 },
      { type: 'Private Nomad Pod', price: 1950, availableBeds: 1 },
    ],
  },
  {
    id: 'hostel-03',
    name: 'Grace Girls Executive Residency',
    slug: 'grace-girls-executive-residency',
    city: 'Pune',
    area: 'FC Road, Shivajinagar',
    distanceToCampus: '200m from Fergusson College Gate 3 · 5 mins to Symbiosis SB Road',
    rating: 4.95,
    reviewCount: 260,
    startingPrice: 9200,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'female_only', 'top_rated', 'zero_brokerage'],
    category: 'female_only',
    amenities: ['wifi', 'ac', 'laundry', 'mess', 'power_backup', 'cctv', 'geyser'],
    featured: true,
    description: 'Safe, premium girls-only student residency with dual biometric entry turnstiles, CCTV monitored corridors, in-house female warden, and hygienic Maharashtrian & North Indian meal rotation.',
    availableBeds: 3,
    curfew: '10:00 PM (App notification sent to parents for late slips)',
    messInfo: 'Nutritious breakfast, tiffin packing for college, and freshly cooked dinner',
    electricity: 'Included up to 50 units/bed; extra charged at ₹8.50/unit',
    auditDate: 'Oct 15, 2026',
    wardenContact: 'Mrs. Sunita Deshmukh (Resident Warden)',
    roomOptions: [
      { type: 'Double Sharing AC with Attached Bath', price: 9200, availableBeds: 2 },
      { type: 'Single Deluxe Room with Balcony', price: 14000, availableBeds: 1 },
    ],
  },
  {
    id: 'hostel-04',
    name: 'Kota Toppers Haven PG',
    slug: 'kota-toppers-haven-pg',
    city: 'Kota',
    area: 'Landmark City, Kunhari',
    distanceToCampus: '100m to Allen Samyak Campus · 5 mins walk to Resonance & Motion',
    rating: 4.75,
    reviewCount: 195,
    startingPrice: 7800,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'student_popular', 'zero_brokerage'],
    category: 'student',
    amenities: ['wifi', 'ac', 'mess', 'power_backup', 'cctv', 'study_lounge', 'geyser'],
    featured: true,
    description: 'Designed specifically for NEET and JEE aspirants: soundproof study rooms, ergonomic study chairs with footrests, mild non-greasy food, and weekly counselor visits.',
    availableBeds: 6,
    curfew: '9:30 PM strict (Study hours 10 PM - 6 AM enforced)',
    messInfo: 'High-protein diet planned for competitive exam stamina (Milk & fruits daily)',
    electricity: 'Prepaid smart meters in each room (pay as you use)',
    auditDate: 'Oct 20, 2026',
    wardenContact: 'Mr. Dinesh Choudhary (Hostel Manager)',
    roomOptions: [
      { type: 'Double Sharing Study Room (AC)', price: 7800, availableBeds: 4 },
      { type: 'Single Focused Study Cabin (AC)', price: 11500, availableBeds: 2 },
    ],
  },
  {
    id: 'hostel-05',
    name: 'Powai Tech & Studio Suites',
    slug: 'powai-tech-studio-suites',
    city: 'Mumbai',
    area: 'Hiranandani Gardens, Powai',
    distanceToCampus: '1.2km to IIT Bombay Main Gate · 8 mins auto to Kanjurmarg Station',
    rating: 4.85,
    reviewCount: 154,
    startingPrice: 14500,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated', 'zero_brokerage'],
    category: 'private',
    amenities: ['wifi', 'ac', 'laundry', 'power_backup', 'gym', 'study_lounge', 'geyser'],
    featured: true,
    description: 'Modern studio living for postgraduate scholars, founders, and tech interns. Attached kitchenette, weekly linen change, dedicated 500 Mbps backup lines, and terrace lounge.',
    availableBeds: 2,
    curfew: 'No curfew · Digital smart lock access',
    messInfo: 'Self-cooking equipped kitchen + optional catering partnership (₹3,000/mo)',
    electricity: 'Billed monthly at actual Maharashtra domestic rate',
    auditDate: 'Oct 30, 2026',
    wardenContact: 'Property Concierge (Available 8 AM - 10 PM)',
    roomOptions: [
      { type: 'Private Studio with Kitchenette', price: 14500, availableBeds: 1 },
      { type: 'Twin Executive Suite', price: 10500, availableBeds: 1 },
    ],
  },
  {
    id: 'hostel-06',
    name: 'The Himalayan Huddle',
    slug: 'the-himalayan-huddle',
    city: 'Dehradun',
    area: 'Rajpur Road, Old Dehradun',
    distanceToCampus: 'Near DIT & Graphic Era shuttle point · 15 mins to Mussoorie diversion',
    rating: 4.9,
    reviewCount: 210,
    startingPrice: 650,
    priceUnit: 'night',
    images: [
      'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1520277739336-7bf67edfa768?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated', 'zero_brokerage'],
    category: 'coworking',
    amenities: ['wifi', 'laundry', 'power_backup', 'study_lounge', 'geyser'],
    featured: true,
    description: 'Scenic mountain backpacker & workation lodge overlooking Doon Valley. Community bonfires on Friday evenings, solar hot water, and quiet library spaces for remote workers and students.',
    availableBeds: 5,
    curfew: '11:00 PM gate lock (Host available for night arrivals)',
    messInfo: 'Fresh Pahadi breakfast included; mountain view cafe serves home-cooked dal chawal',
    electricity: 'Included in stay tariff',
    auditDate: 'Nov 01, 2026',
    wardenContact: 'Devinder Rawat (Lodge Owner & Host)',
    roomOptions: [
      { type: 'Dorm Bunk with Valley View', price: 650, availableBeds: 4 },
      { type: 'Attic Private Pine Room', price: 1800, availableBeds: 1 },
    ],
  },
];
