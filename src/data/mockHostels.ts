export type HostelCategory = 'all' | 'student' | 'backpacker' | 'female_only' | 'private' | 'coworking';

export type HostelAmenity = 'wifi' | 'ac' | 'laundry' | 'mess' | 'power_backup' | 'gym' | 'cctv' | 'study_lounge';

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
  badges: ('verified' | 'top_rated' | 'female_only' | 'student_popular')[];
  category: HostelCategory;
  amenities: HostelAmenity[];
  featured: boolean;
  description: string;
  availableBeds: number;
}

export const CATEGORIES: { id: HostelCategory; label: string; count: number }[] = [
  { id: 'all', label: 'All Stays', count: 18 },
  { id: 'student', label: 'Student Hostels', count: 9 },
  { id: 'backpacker', label: 'Backpacker Hubs', count: 4 },
  { id: 'female_only', label: 'Female-Only Dorms', count: 3 },
  { id: 'private', label: 'Private Rooms', count: 5 },
  { id: 'coworking', label: 'Co-Working Stays', count: 2 },
];

export const MOCK_HOSTELS: Hostel[] = [
  {
    id: 'hostel-01',
    name: 'North Campus Scholar Den',
    slug: 'north-campus-scholar-den',
    city: 'Delhi',
    area: 'Kamla Nagar, North Campus',
    distanceToCampus: '350m from Hansraj & SRCC',
    rating: 4.9,
    reviewCount: 312,
    startingPrice: 8500,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated', 'student_popular'],
    category: 'student',
    amenities: ['wifi', 'ac', 'laundry', 'mess', 'power_backup', 'cctv', 'study_lounge'],
    featured: true,
    description: 'Premier student hostel with curated 4-times meal plan, biometric security, and dedicated silent study zones.',
    availableBeds: 4,
  },
  {
    id: 'hostel-02',
    name: 'Koramangala Nomad Social',
    slug: 'koramangala-nomad-social',
    city: 'Bengaluru',
    area: '4th Block, Koramangala',
    distanceToCampus: '500m to Sony Signal Hub & Cafes',
    rating: 4.8,
    reviewCount: 420,
    startingPrice: 750,
    priceUnit: 'night',
    images: [
      'https://images.unsplash.com/photo-1520277739336-7bf67edfa768?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated'],
    category: 'backpacker',
    amenities: ['wifi', 'ac', 'laundry', 'power_backup', 'study_lounge'],
    featured: true,
    description: 'Vibrant backpacker and tech nomad hub featuring rooftop cafe events, high-speed 300 Mbps mesh wifi, and communal dinners.',
    availableBeds: 8,
  },
  {
    id: 'hostel-03',
    name: 'Grace Women\'s Executive Residency',
    slug: 'grace-womens-executive-residency',
    city: 'Pune',
    area: 'FC Road, Shivajinagar',
    distanceToCampus: '200m from Fergusson College',
    rating: 4.95,
    reviewCount: 260,
    startingPrice: 9200,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'female_only', 'top_rated'],
    category: 'female_only',
    amenities: ['wifi', 'ac', 'laundry', 'mess', 'power_backup', 'cctv'],
    featured: true,
    description: 'Exclusive 24/7 guarded girls residency with biometric turnstiles, hygienic chef-cooked meals, and in-house gym.',
    availableBeds: 3,
  },
  {
    id: 'hostel-04',
    name: 'Kota Toppers Haven',
    slug: 'kota-toppers-haven',
    city: 'Kota',
    area: 'Landmark City, Kunhari',
    distanceToCampus: '100m from Allen & Resonance',
    rating: 4.75,
    reviewCount: 195,
    startingPrice: 7800,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'student_popular'],
    category: 'student',
    amenities: ['wifi', 'ac', 'mess', 'power_backup', 'cctv', 'study_lounge'],
    featured: true,
    description: 'Acoustically soundproofed study rooms, customized nutritious diet for NEET/JEE aspirants, and regular mental wellness sessions.',
    availableBeds: 6,
  },
  {
    id: 'hostel-05',
    name: 'Powai Lakefront Suite Hostels',
    slug: 'powai-lakefront-suite-hostels',
    city: 'Mumbai',
    area: 'Hiranandani, Powai',
    distanceToCampus: '1.2km from IIT Bombay Main Gate',
    rating: 4.85,
    reviewCount: 154,
    startingPrice: 14500,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated'],
    category: 'private',
    amenities: ['wifi', 'ac', 'laundry', 'power_backup', 'gym', 'study_lounge'],
    featured: true,
    description: 'Modern private studio rooms with attached washrooms, weekly housekeeping, high-speed fiber internet, and gym access.',
    availableBeds: 2,
  },
  {
    id: 'hostel-06',
    name: 'The Himalayan Huddle',
    slug: 'the-himalayan-huddle',
    city: 'Dehradun',
    area: 'Rajpur Road',
    distanceToCampus: 'Close to DIT & UPES Shuttle',
    rating: 4.9,
    reviewCount: 180,
    startingPrice: 800,
    priceUnit: 'night',
    images: [
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated'],
    category: 'coworking',
    amenities: ['wifi', 'laundry', 'mess', 'power_backup', 'study_lounge'],
    featured: true,
    description: 'Scenic valley-view mountain retreat with ergonomic workstations, bonfire evenings, and home-style Garhwali cuisine.',
    availableBeds: 5,
  },
  {
    id: 'hostel-07',
    name: 'Ansal Student Living',
    slug: 'ansal-student-living',
    city: 'Delhi',
    area: 'Satya Niketan, South Campus',
    distanceToCampus: '150m from Venkateswara College',
    rating: 4.7,
    reviewCount: 240,
    startingPrice: 7900,
    priceUnit: 'month',
    images: [
      'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'student_popular'],
    category: 'student',
    amenities: ['wifi', 'ac', 'laundry', 'mess', 'power_backup', 'cctv'],
    featured: false,
    description: 'Vibrant student quarter located directly in South Campus foodie street with daily housekeeping and unlimited tea/coffee.',
    availableBeds: 7,
  },
  {
    id: 'hostel-08',
    name: 'Indiranagar Colive & Hostel',
    slug: 'indiranagar-colive-hostel',
    city: 'Bengaluru',
    area: '100ft Road, Indiranagar',
    distanceToCampus: 'Near Indiranagar Metro Station',
    rating: 4.88,
    reviewCount: 310,
    startingPrice: 1100,
    priceUnit: 'night',
    images: [
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
    ],
    badges: ['verified', 'top_rated'],
    category: 'coworking',
    amenities: ['wifi', 'ac', 'laundry', 'power_backup', 'gym'],
    featured: false,
    description: 'Chic urban co-living space with soundproof meeting pods, gaming console lounge, and weekend community pub crawls.',
    availableBeds: 4,
  },
];
