import { useState, useEffect } from 'react';
import { Trip } from '../types/trip';
import { Booking } from '../types/booking';
import { CompanySettings } from '../types/settings';
import {
  PaymentTransaction,
  Expense,
  Refund,
  TripProfitLoss,
  FinanceOverviewStats,
  MonthlyFinancialSummary
} from '../types/finance';

const STORAGE_KEYS = {
  TRIPS: 'northbound_trips_v1',
  BOOKINGS: 'northbound_bookings_v1',
  SETTINGS: 'northbound_settings_v1',
  TRANSACTIONS: 'northbound_transactions_v1',
  EXPENSES: 'northbound_expenses_v1',
  REFUNDS: 'northbound_refunds_v1'
};

const UPDATE_EVENT = 'northbound-data-updated';

// Initial pre-seeded trips matching existing website
const INITIAL_TRIPS: Trip[] = [
  {
    id: 'hunza-autumn',
    season: 'autumn-winter',
    title: 'Autumn in Hunza & Khunjerab Pass',
    destination: 'Hunza Valley',
    location: 'Gilgit-Baltistan · Karakoram Highway',
    dates: 'Oct 18 - Oct 25, 2026',
    departureDate: '2026-10-18',
    returnDate: '2026-10-25',
    duration: '8 Days / 7 Nights',
    pricePerPerson: 89000,
    formattedPrice: 'PKR 89,000',
    groupSize: 'Max 12 explorers',
    totalSeats: 12,
    bookedSeats: 8,
    spotsLeft: 4,
    badge: 'Filling Fast',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    image: 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/9b93e.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Experience northern Pakistan’s golden autumn season as poplar and apricot trees turn amber across the Hunza Valley beneath Rakaposhi and Ultar Sar.',
    highlights: [
      'Golden poplar foliage across Karimabad & Altit / Baltit Forts',
      'Attabad Lake boating & Passu suspension bridge crossing',
      'High altitude drive to Khunjerab Pass (Pakistan-China border at 4,693m)',
    ],
    itinerary: [
      { day: 1, title: 'Islamabad to Naran / Chilas', description: 'Scenic drive via Hazara Motorway and Babusar Pass with stops at Lulusar Lake.' },
      { day: 2, title: 'Arrival in Karimabad, Hunza', description: 'Spectacular views of Rakaposhi viewpoint; check-in at luxury boutique hotel in Karimabad.' },
      { day: 3, title: 'Altit & Baltit Ancient Forts', description: 'Heritage guided walk through 800-year-old Baltit Fort and local organic orchards.' },
      { day: 4, title: 'Attabad Lake & Passu Cones', description: 'Turquoise boat cruise on Attabad Lake; hike across iconic Passu suspension bridge.' },
      { day: 5, title: 'Khunjerab National Park & Border', description: 'Ascend to 4,693m world’s highest paved international border with China.' },
      { day: 6, title: 'Duikar Eagles Nest Sunset', description: 'Panoramic 360-degree sunset over Ladyfinger Peak and Golden Peak.' },
      { day: 7, title: 'Return Journey to Besham', description: 'Scenic Karakoram Highway cruise alongside Indus river gorges.' },
      { day: 8, title: 'Besham to Islamabad', description: 'Farewell lunch and safe arrival in Islamabad by evening.' }
    ],
    included: [
      'Executive air-conditioned Grand Cabin / Coaster',
      '7 nights quality hotel accommodation on twin-sharing basis',
      'Breakfast and dinner throughout the expedition',
      'All toll taxes, fuel, driver allowances and park entry permits',
      'Certified high-altitude mountain expedition lead & first aid kit'
    ],
    excluded: [
      'Personal gear, porter service, and laundry expenses',
      'Attabad boating and optional water sports charges',
      'Personal emergency evacuation or medical insurance'
    ],
    instructions: [
      'Bring warm layered thermal clothing and sturdy hiking footwear.',
      'Carry valid original CNIC or Passport at all security checkpoints.',
      'Stay hydrated to adjust smoothly to altitude changes.'
    ],
    customFields: [
      {
        id: 'cf-cnic',
        label: 'CNIC / Passport Number',
        type: 'text',
        required: true,
        placeholder: '35201-xxxxxxx-x'
      },
      {
        id: 'cf-emergency',
        label: 'Emergency Contact Person & Phone',
        type: 'text',
        required: true,
        placeholder: 'e.g. Brother: Ali (+92 300 0000000)'
      },
      {
        id: 'cf-pickup',
        label: 'Preferred Islamabad Pickup Point',
        type: 'select',
        required: true,
        options: ['Islamabad Airport (ISB)', 'Centaurus Mall F-8', 'I-8 Markaz Habibi', 'Faizabad Terminal']
      },
      {
        id: 'cf-gear',
        label: 'Do you need sleeping bag / trekking pole rental?',
        type: 'select',
        required: false,
        options: ['No, I will bring my own gear', 'Sleeping bag required (+PKR 1,500)', 'Trekking poles required (+PKR 800)', 'Both required']
      },
      {
        id: 'cf-terms',
        label: 'I accept mountain expedition safety guidelines & rules',
        type: 'checkbox',
        required: true
      }
    ],
    status: 'Published',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-11-15T12:00:00Z'
  },
  {
    id: 'skardu-winter',
    season: 'autumn-winter',
    title: 'Winter Wonderland Skardu & Cold Desert',
    destination: 'Skardu & Katpana',
    location: 'Baltistan · Katpana Desert & Shangrila',
    dates: 'Dec 20 - Dec 27, 2026',
    departureDate: '2026-12-20',
    returnDate: '2026-12-27',
    duration: '8 Days / 7 Nights',
    pricePerPerson: 98000,
    formattedPrice: 'PKR 98,000',
    groupSize: 'Max 10 explorers',
    totalSeats: 10,
    bookedSeats: 7,
    spotsLeft: 3,
    badge: 'Guaranteed Departure',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    image: 'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/f23d0.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Witness snow-covered sand dunes of the world’s highest cold desert, frozen Kachura lakes, and serene heritage fort palaces in Baltistan.',
    highlights: [
      'Snow-dusted dunes of Katpana Cold Desert & Lower Kachura Resort',
      'Upper Kachura Lake frozen vistas & heritage tour of Shigar Fort',
      'Stargazing under crisp Himalayan winter skies in heated luxury glamping',
    ],
    itinerary: [
      { day: 1, title: 'Islamabad to Chilas', description: 'Departure via KKH to Chilas riverside resthouse.' },
      { day: 2, title: 'Chilas to Skardu Valley', description: 'Pass the junction of 3 colossal mountain ranges: Himalaya, Karakoram, and Hindu Kush.' },
      { day: 3, title: 'Shangrila Resort & Lower Kachura', description: 'Visit heart-shaped lake and walk along frozen Upper Kachura shoreline.' },
      { day: 4, title: 'Katpana Cold Desert Snow Walk', description: 'Snow photography and warm bonfire evening in the dunes.' },
      { day: 5, title: 'Serena Shigar Fort & Palace', description: 'Heritage tour of 400-year-old Raja palace and Balti artisan village.' },
      { day: 6, title: 'Khaplu Palace & Chaqchan Mosque', description: 'Visit 700-year-old timber mosque and scenic valley viewpoints.' },
      { day: 7, title: 'Skardu to Naran / Besham', description: 'Return mountain drive with traditional dried fruit shopping in Skardu bazaar.' },
      { day: 8, title: 'Arrival back in Islamabad', description: 'Arrival in capital city.' }
    ],
    included: [
      'Specialized heated 4x4 mountain jeeps and coasters',
      'Heated luxury glamping and boutique hotel suites',
      'All meals (breakfast, lunch and gourmet dinners)',
      'Bonfire and local music evening in Katpana Desert'
    ],
    excluded: [
      'Winter thermal outerwear rentals',
      'Beverages and personal snacks',
      'Insurance and emergency medical evacuations'
    ],
    instructions: [
      'Minus temperatures are expected; pack heavy down jackets, gloves, and thermal inners.',
      'Power banks are essential as battery performance degrades in cold weather.'
    ],
    status: 'Published',
    createdAt: '2026-10-05T10:00:00Z',
    updatedAt: '2026-11-15T12:00:00Z'
  },
  {
    id: 'fairy-meadows-trek',
    season: 'spring-summer',
    title: 'Fairy Meadows & Nanga Parbat Basecamp Trek',
    destination: 'Fairy Meadows',
    location: 'Diamer · Raikhot Glacier & Beyal Camp',
    dates: 'May 16 - May 22, 2027',
    departureDate: '2027-05-16',
    returnDate: '2027-05-22',
    duration: '7 Days / 6 Nights',
    pricePerPerson: 92000,
    formattedPrice: 'PKR 92,000',
    groupSize: 'Max 8 explorers',
    totalSeats: 8,
    bookedSeats: 6,
    spotsLeft: 2,
    badge: 'Only 2 Spots Left',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    image: 'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/6194b.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'An iconic alpine adventure featuring the thrilling Raikhot gorge 4x4 ride and cozy wooden cabins facing Nanga Parbat’s colossal 8,126m Killer Mountain face.',
    highlights: [
      'Thrilling 4x4 mountain jeep ride through the iconic Raikhot Gorge',
      'Cozy log-cabin stays facing the colossal 8,126m Killer Mountain face',
      'Pine forest trek to Beyal Camp and German Viewpoint glacier field',
    ],
    itinerary: [
      { day: 1, title: 'Islamabad to Raikhot Bridge', description: 'Scenic drive to Raikhot Bridge checkpoint.' },
      { day: 2, title: 'Raikhot Jeep Track & Trek', description: 'Exhilarating 4x4 ride to Tattu Village followed by scenic pine forest trek to Fairy Meadows.' },
      { day: 3, title: 'Beyal Camp & Nanga Parbat Base', description: 'Day trek to Beyal Camp and German Viewpoint with direct view of Raikhot Glacier.' },
      { day: 4, title: 'Reflection Lake & Village Life', description: 'Leisure exploration around wooden huts and mirror lakes reflecting snow summits.' },
      { day: 5, title: 'Trek Down & Chilas Stay', description: 'Descend to Tattu village and return via jeeps to riverside hotel.' },
      { day: 6, title: 'Chilas to Besham', description: 'Scenic return through Indus River valley.' },
      { day: 7, title: 'Besham to Islamabad', description: 'Drop off in Islamabad.' }
    ],
    included: [
      'Mountain guide and 4x4 Raikhot jeep charter',
      'Wooden cottage accommodations with front-row mountain views',
      'Daily meals and hot teas on trek',
      'National park entry permits'
    ],
    excluded: [
      'Horse/mule riding fees on trek',
      'Personal trekking poles and sleeping bags'
    ],
    instructions: [
      'Moderate fitness required for the 3-hour trek from Tattu to Fairy Meadows.',
      'Pack light backpacks as wheeled luggage cannot be brought onto the trail.'
    ],
    status: 'Published',
    createdAt: '2026-10-10T10:00:00Z',
    updatedAt: '2026-11-15T12:00:00Z'
  },
  {
    id: 'kumrat-katora',
    season: 'spring-summer',
    title: 'Kumrat Valley & Katora Glacial Lake Wilderness',
    destination: 'Kumrat Valley',
    location: 'Upper Dir & Kohistan · Panjkora River',
    dates: 'Jun 12 - Jun 18, 2027',
    departureDate: '2027-06-12',
    returnDate: '2027-06-18',
    duration: '7 Days / 6 Nights',
    pricePerPerson: 68000,
    formattedPrice: 'PKR 68,000',
    groupSize: 'Max 12 explorers',
    totalSeats: 12,
    bookedSeats: 6,
    spotsLeft: 6,
    badge: 'Early Bird Pricing',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/2e30a.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80'
    ],
    description: 'Dense virgin deodar forests, roaring glacial streams, and an unforgettable mountain hike to the turquoise bowl of Katora Lake in Upper Dir.',
    highlights: [
      'Dense virgin deodar pine forests along the raging Panjkora River',
      'Guided wilderness trek to the emerald bowl of Katora Lake (3,500m)',
      'Traditional campfire barbecue nights under starry Hindukush skies',
    ],
    itinerary: [
      { day: 1, title: 'Islamabad to Thal via Swat Motorway', description: 'Drive through Lowari tunnel route to Thal heritage wooden mosque.' },
      { day: 2, title: 'Thal to Kumrat Forest & Kala Chashma', description: 'Off-road 4x4 safari into the heart of virgin pine woods.' },
      { day: 3, title: 'Trek to Katora Glacial Lake', description: 'Scenic alpine hike past Do Janga to emerald Katora Lake.' },
      { day: 4, title: 'Kumrat Waterfall & Riverside Camping', description: 'Relaxing day fishing, photography, and campfire barbecue.' },
      { day: 5, title: 'Kumrat to Timergara', description: 'Scenic drive along river valleys.' },
      { day: 6, title: 'Timergara to Islamabad', description: 'Safe arrival back in Islamabad.' },
      { day: 7, title: 'Buffer & Rest Day', description: 'Expedition completion.' }
    ],
    included: [
      'Transport and specialized 4x4 mountain jeeps',
      'Glamping tents and forest resort rooms',
      'All meals and camp barbecue night',
      'Experienced local mountain guide'
    ],
    excluded: [
      'Personal camping gear',
      'Snacks and soft drinks'
    ],
    instructions: [
      'Waterproof boots and rain poncho recommended.',
      'No cell coverage in inner forest beyond Thal village.'
    ],
    status: 'Published',
    createdAt: '2026-10-12T10:00:00Z',
    updatedAt: '2026-11-15T12:00:00Z'
  }
];

// Initial bookings for demonstration and operational use
const INITIAL_BOOKINGS: Booking[] = [
  {
    id: 'bkg-101',
    bookingReference: 'NB-2026-8812',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    customerName: 'Zainab Ahmed',
    phoneNumber: '+92 300 5544321',
    email: 'zainab.ahmed@example.com',
    numberOfParticipants: 2,
    participants: [
      { name: 'Zainab Ahmed', age: 29, gender: 'Female', cnicOrPassport: '61101-1234567-1' },
      { name: 'Bilal Farooq', age: 31, gender: 'Male', cnicOrPassport: '61101-7654321-2' }
    ],
    totalBookingAmount: 178000,
    formattedAmount: 'PKR 178,000',
    bookingDate: '2026-11-10T14:30:00Z',
    bookingStatus: 'Confirmed',
    payment: {
      status: 'Paid',
      method: 'Bank Transfer',
      amountReceived: 178000,
      paymentDate: '2026-11-11T09:15:00Z',
      notes: 'Full amount received via Meezan Bank IBFT #TXN-99812'
    },
    specialRequests: 'Window seats on coaster and vegetarian meal preference.',
    customAnswers: [
      { fieldId: 'cf-cnic', label: 'CNIC / Passport Number', value: '61101-1234567-1' },
      { fieldId: 'cf-emergency', label: 'Emergency Contact Person & Phone', value: 'Brother: Tariq Ahmed (+92 321 5556677)' },
      { fieldId: 'cf-pickup', label: 'Preferred Islamabad Pickup Point', value: 'Centaurus Mall F-8' },
      { fieldId: 'cf-gear', label: 'Do you need sleeping bag / trekking pole rental?', value: 'Sleeping bag required (+PKR 1,500)' },
      { fieldId: 'cf-terms', label: 'I accept mountain expedition safety guidelines & rules', value: true }
    ],
    auditTrail: [
      { timestamp: '2026-11-10T14:30:00Z', action: 'Booking Created', actor: 'Customer Online', note: 'Initial reservation placed' },
      { timestamp: '2026-11-11T09:30:00Z', action: 'Payment Verified', actor: 'Admin', note: 'Marked as Paid via Bank Transfer' },
      { timestamp: '2026-11-11T09:35:00Z', action: 'Status Updated', actor: 'Admin', note: 'Status changed from Pending to Confirmed' }
    ]
  },
  {
    id: 'bkg-102',
    bookingReference: 'NB-2026-8815',
    tripId: 'skardu-winter',
    tripTitle: 'Winter Wonderland Skardu & Cold Desert',
    customerName: 'Hamza Tariq',
    phoneNumber: '+92 321 9876543',
    email: 'hamza.tariq@example.pk',
    numberOfParticipants: 1,
    participants: [
      { name: 'Hamza Tariq', age: 34, gender: 'Male', cnicOrPassport: '35201-9876543-5' }
    ],
    totalBookingAmount: 98000,
    formattedAmount: 'PKR 98,000',
    bookingDate: '2026-11-12T16:45:00Z',
    bookingStatus: 'Pending',
    payment: {
      status: 'Paid',
      method: 'Bank Transfer',
      amountReceived: 40000,
      paymentDate: '2026-11-13T10:00:00Z',
      notes: 'Partial advance deposit received (Remaining: PKR 58,000)'
    },
    specialRequests: 'Single room supplement requested if available.',
    auditTrail: [
      { timestamp: '2026-11-12T16:45:00Z', action: 'Booking Created', actor: 'Customer Online', note: 'Initial reservation placed' }
    ]
  },
  {
    id: 'bkg-103',
    bookingReference: 'NB-2026-8818',
    tripId: 'fairy-meadows-trek',
    tripTitle: 'Fairy Meadows & Nanga Parbat Basecamp Trek',
    customerName: 'Ayesha Siddiqui',
    phoneNumber: '+92 333 4567890',
    email: 'ayesha.s@example.com',
    numberOfParticipants: 2,
    participants: [
      { name: 'Ayesha Siddiqui', age: 26, gender: 'Female', cnicOrPassport: '42101-5544332-6' },
      { name: 'Fatima Noor', age: 25, gender: 'Female', cnicOrPassport: '42101-7788990-8' }
    ],
    totalBookingAmount: 184000,
    formattedAmount: 'PKR 184,000',
    bookingDate: '2026-11-14T11:20:00Z',
    bookingStatus: 'Confirmed',
    payment: {
      status: 'Paid',
      method: 'Cash',
      amountReceived: 184000,
      paymentDate: '2026-11-14T15:00:00Z',
      notes: 'Cash received at Islamabad head office'
    },
    specialRequests: 'Trekking poles rental needed for both participants.',
    auditTrail: [
      { timestamp: '2026-11-14T11:20:00Z', action: 'Booking Created', actor: 'Customer Online', note: 'Initial reservation placed' },
      { timestamp: '2026-11-14T15:10:00Z', action: 'Status Updated', actor: 'Admin', note: 'Confirmed with Cash payment' }
    ]
  },
  {
    id: 'bkg-104',
    bookingReference: 'NB-2026-8820',
    tripId: 'kumrat-katora',
    tripTitle: 'Kumrat Valley & Katora Glacial Lake Wilderness',
    customerName: 'Omer Mansoor',
    phoneNumber: '+92 345 1122334',
    email: 'omer.m@example.org',
    numberOfParticipants: 1,
    participants: [
      { name: 'Omer Mansoor', age: 28, gender: 'Male', cnicOrPassport: '37405-2233445-3' }
    ],
    totalBookingAmount: 68000,
    formattedAmount: 'PKR 68,000',
    bookingDate: '2026-11-08T09:10:00Z',
    bookingStatus: 'Cancelled',
    payment: {
      status: 'Unpaid',
      amountReceived: 0,
      notes: 'Customer canceled due to personal scheduling conflict'
    },
    specialRequests: '',
    auditTrail: [
      { timestamp: '2026-11-08T09:10:00Z', action: 'Booking Created', actor: 'Customer Online', note: 'Initial reservation placed' },
      { timestamp: '2026-11-09T10:00:00Z', action: 'Booking Cancelled', actor: 'Customer Request', note: 'Seat released back to inventory' }
    ]
  }
];

// Initial Finance Transactions (Income)
const INITIAL_TRANSACTIONS: PaymentTransaction[] = [
  {
    id: 'tx-2026-001',
    bookingId: 'bkg-101',
    bookingReference: 'NB-2026-8812',
    customerName: 'Zainab Ahmed',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    amount: 178000,
    paymentDate: '2026-11-11',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'TXN-99812-MZB',
    notes: 'Full payment received via Meezan Bank IBFT',
    recordedBy: 'Admin',
    createdAt: '2026-11-11T09:15:00Z'
  },
  {
    id: 'tx-2026-002',
    bookingId: 'bkg-102',
    bookingReference: 'NB-2026-8815',
    customerName: 'Hamza Tariq',
    tripId: 'skardu-winter',
    tripTitle: 'Winter Wonderland Skardu & Cold Desert',
    amount: 40000,
    paymentDate: '2026-11-13',
    paymentMethod: 'Bank Transfer',
    referenceNumber: 'TXN-44210-HBL',
    notes: 'Partial advance deposit received (Remaining: PKR 58,000)',
    recordedBy: 'Admin',
    createdAt: '2026-11-13T10:00:00Z'
  },
  {
    id: 'tx-2026-003',
    bookingId: 'bkg-103',
    bookingReference: 'NB-2026-8818',
    customerName: 'Ayesha Siddiqui',
    tripId: 'fairy-meadows-trek',
    tripTitle: 'Fairy Meadows & Nanga Parbat Basecamp Trek',
    amount: 184000,
    paymentDate: '2026-11-14',
    paymentMethod: 'Cash',
    referenceNumber: 'RCP-2026-042',
    notes: 'Cash payment received at Islamabad head office',
    recordedBy: 'Admin',
    createdAt: '2026-11-14T15:00:00Z'
  }
];

// Initial Expenses
const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-2026-001',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    category: 'Transport',
    amount: 48000,
    date: '2026-11-05',
    paymentMethod: 'Bank Transfer',
    isPaid: true,
    description: 'Executive Grand Cabin fuel & licensed mountain driver allowance',
    vendorOrRecipient: 'Northern Wheels Coaster Logistics',
    recordedBy: 'Admin',
    createdAt: '2026-11-05T12:00:00Z',
    updatedAt: '2026-11-05T12:00:00Z'
  },
  {
    id: 'exp-2026-002',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    category: 'Accommodation',
    amount: 65000,
    date: '2026-11-06',
    paymentMethod: 'Bank Transfer',
    isPaid: true,
    description: 'Hotel twin-sharing rooms advance reservation in Karimabad & Passu',
    vendorOrRecipient: 'Hunza Serena & Darbar Hotel',
    recordedBy: 'Admin',
    createdAt: '2026-11-06T14:30:00Z',
    updatedAt: '2026-11-06T14:30:00Z'
  },
  {
    id: 'exp-2026-003',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    category: 'Tour Guide',
    amount: 25000,
    date: '2026-11-08',
    paymentMethod: 'Cash',
    isPaid: true,
    description: 'Certified alpine guide stipend for 8-day expedition',
    vendorOrRecipient: 'Karim Ullah (Certified Mountain Guide)',
    recordedBy: 'Admin',
    createdAt: '2026-11-08T11:00:00Z',
    updatedAt: '2026-11-08T11:00:00Z'
  },
  {
    id: 'exp-2026-004',
    tripId: 'hunza-autumn',
    tripTitle: 'Autumn in Hunza & Khunjerab Pass',
    category: 'Tickets',
    amount: 12000,
    date: '2026-11-09',
    paymentMethod: 'Cash',
    isPaid: true,
    description: 'Khunjerab National Park permits & Altit/Baltit Fort group entry passes',
    vendorOrRecipient: 'GB Wildlife & Parks Dept',
    recordedBy: 'Admin',
    createdAt: '2026-11-09T16:00:00Z',
    updatedAt: '2026-11-09T16:00:00Z'
  },
  {
    id: 'exp-2026-005',
    tripId: 'fairy-meadows-trek',
    tripTitle: 'Fairy Meadows & Nanga Parbat Basecamp Trek',
    category: 'Food',
    amount: 22000,
    date: '2026-11-13',
    paymentMethod: 'Cash',
    isPaid: true,
    description: 'Trek trail lunches, dry fruits, energy bars & bonfire barbecue dinner',
    vendorOrRecipient: 'Al-Madina Provisions Chilas',
    recordedBy: 'Admin',
    createdAt: '2026-11-13T10:00:00Z',
    updatedAt: '2026-11-13T10:00:00Z'
  },
  {
    id: 'exp-2026-006',
    tripId: 'fairy-meadows-trek',
    tripTitle: 'Fairy Meadows & Nanga Parbat Basecamp Trek',
    category: 'Transport',
    amount: 28000,
    date: '2026-11-14',
    paymentMethod: 'Cash',
    isPaid: false,
    description: 'Raikhot Bridge to Tattu Village 4x4 jeeps (Payment due on arrival)',
    vendorOrRecipient: 'Raikhot 4x4 Jeep Drivers Union',
    recordedBy: 'Admin',
    createdAt: '2026-11-14T09:00:00Z',
    updatedAt: '2026-11-14T09:00:00Z'
  },
  {
    id: 'exp-2026-007',
    category: 'Marketing',
    amount: 15000,
    date: '2026-11-01',
    paymentMethod: 'Online / Card',
    isPaid: true,
    description: 'Instagram & Facebook sponsored ad campaign for autumn/winter departures',
    vendorOrRecipient: 'Meta Business Ads',
    recordedBy: 'Admin',
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z'
  },
  {
    id: 'exp-2026-008',
    category: 'Miscellaneous',
    amount: 6500,
    date: '2026-11-02',
    paymentMethod: 'Cash',
    isPaid: true,
    description: 'Medical kit replenishment (Diamox, oxygen canisters, trauma bandages)',
    vendorOrRecipient: 'Shaheen Chemist Islamabad',
    recordedBy: 'Admin',
    createdAt: '2026-11-02T11:00:00Z',
    updatedAt: '2026-11-02T11:00:00Z'
  }
];

// Initial Refunds
const INITIAL_REFUNDS: Refund[] = [
  {
    id: 'rfd-2026-001',
    bookingId: 'bkg-104',
    bookingReference: 'NB-2026-8820',
    customerName: 'Omer Mansoor',
    tripId: 'kumrat-katora',
    tripTitle: 'Kumrat Valley & Katora Glacial Lake Wilderness',
    amount: 15000,
    reason: 'Customer cancelled due to emergency; 15k refunded after 5k policy deduction',
    date: '2026-11-09',
    paymentMethod: 'Bank Transfer',
    status: 'Completed',
    transactionReference: 'RFD-IBFT-77218',
    notes: 'Transferred to customer Meezan account',
    recordedBy: 'Admin',
    createdAt: '2026-11-09T14:00:00Z'
  }
];

// Initial company contact settings matching current website
const INITIAL_SETTINGS: CompanySettings = {
  companyName: 'Northbound by HBR',
  tagline: 'Premier Touring Agency & Curated Expeditions',
  introduction: 'Book your expedition in minutes, cherish the memories for a lifetime. Handcrafted journeys through the Karakoram, Himalayas, and Hindu Kush.',
  contactEmail: 'contact@northbound.pk',
  supportPhone: '+92 51 2894567',
  whatsappNumber: '+92 300 8504321',
  officeAddress: 'Executive Tower 4th Floor, Blue Area, Islamabad, Pakistan',
  socialLinks: {
    instagram: 'https://instagram.com/northbound.pk',
    facebook: 'https://facebook.com/northboundhbr',
    youtube: 'https://youtube.com/@northboundexpeditions',
    twitter: 'https://twitter.com/northboundpk'
  }
};

// Dispatch storage update event to reactive listeners
function notifyUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(UPDATE_EVENT));
  }
}

// Storage Accessors
export const store = {
  // Trips
  getTrips(): Trip[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TRIPS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.TRIPS, JSON.stringify(INITIAL_TRIPS));
        return INITIAL_TRIPS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_TRIPS;
    }
  },

  getTripById(id: string): Trip | undefined {
    return this.getTrips().find((t) => t.id === id);
  },

  saveTrip(trip: Trip): void {
    const trips = this.getTrips();
    const index = trips.findIndex((t) => t.id === trip.id);
    if (index >= 0) {
      trips[index] = { ...trip, updatedAt: new Date().toISOString() };
    } else {
      trips.unshift({ ...trip, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    }
    localStorage.setItem(STORAGE_KEYS.TRIPS, JSON.stringify(trips));
    notifyUpdate();
  },

  deleteTrip(id: string): void {
    const trips = this.getTrips().filter((t) => t.id !== id);
    localStorage.setItem(STORAGE_KEYS.TRIPS, JSON.stringify(trips));
    notifyUpdate();
  },

  // Bookings
  getBookings(): Booking[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(INITIAL_BOOKINGS));
        return INITIAL_BOOKINGS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_BOOKINGS;
    }
  },

  getBookingById(id: string): Booking | undefined {
    return this.getBookings().find((b) => b.id === id);
  },

  saveBooking(booking: Booking): void {
    const bookings = this.getBookings();
    const index = bookings.findIndex((b) => b.id === booking.id);
    if (index >= 0) {
      bookings[index] = booking;
    } else {
      bookings.unshift(booking);
      // Auto-update booked seats on the trip
      const trip = this.getTripById(booking.tripId);
      if (trip && booking.bookingStatus !== 'Cancelled') {
        const newBooked = Math.min(trip.totalSeats, trip.bookedSeats + booking.numberOfParticipants);
        this.saveTrip({
          ...trip,
          bookedSeats: newBooked,
          spotsLeft: Math.max(0, trip.totalSeats - newBooked)
        });
      }
    }
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
    notifyUpdate();
  },

  updateBookingStatus(id: string, newStatus: Booking['bookingStatus'], actor = 'Admin', note = ''): void {
    const booking = this.getBookingById(id);
    if (!booking) return;

    const previousStatus = booking.bookingStatus;
    if (previousStatus === newStatus) return;

    booking.bookingStatus = newStatus;
    booking.auditTrail.push({
      timestamp: new Date().toISOString(),
      action: `Status changed to ${newStatus}`,
      actor,
      note: note || `Updated from ${previousStatus} to ${newStatus}`
    });

    // Handle seat counts when confirming or cancelling
    const trip = this.getTripById(booking.tripId);
    if (trip) {
      if (newStatus === 'Cancelled' && previousStatus !== 'Cancelled') {
        // Release seats back
        const newBooked = Math.max(0, trip.bookedSeats - booking.numberOfParticipants);
        this.saveTrip({
          ...trip,
          bookedSeats: newBooked,
          spotsLeft: Math.max(0, trip.totalSeats - newBooked)
        });
      } else if (previousStatus === 'Cancelled' && newStatus !== 'Cancelled') {
        // Re-claim seats
        const newBooked = Math.min(trip.totalSeats, trip.bookedSeats + booking.numberOfParticipants);
        this.saveTrip({
          ...trip,
          bookedSeats: newBooked,
          spotsLeft: Math.max(0, trip.totalSeats - newBooked)
        });
      }
    }

    this.saveBooking(booking);
  },

  updatePaymentDetails(id: string, payment: Booking['payment'], actor = 'Admin', note = ''): void {
    const booking = this.getBookingById(id);
    if (!booking) return;

    booking.payment = { ...booking.payment, ...payment };
    booking.auditTrail.push({
      timestamp: new Date().toISOString(),
      action: `Payment updated: ${payment.status}`,
      actor,
      note: note || `Payment marked as ${payment.status} via ${payment.method || 'manual'}`
    });

    this.saveBooking(booking);
  },

  deleteBooking(id: string): void {
    const bookings = this.getBookings().filter((b) => b.id !== id);
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(bookings));
    notifyUpdate();
  },

  // Settings
  getSettings(): CompanySettings {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_SETTINGS));
        return INITIAL_SETTINGS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_SETTINGS;
    }
  },

  saveSettings(settings: CompanySettings): void {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    notifyUpdate();
  },

  // --- FINANCE MODULE METHODS ---

  // 1. Transactions (Income)
  getTransactions(): PaymentTransaction[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(INITIAL_TRANSACTIONS));
        return INITIAL_TRANSACTIONS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_TRANSACTIONS;
    }
  },

  getTransactionsByBookingId(bookingId: string): PaymentTransaction[] {
    return this.getTransactions().filter((tx) => tx.bookingId === bookingId);
  },

  recordPayment(data: Omit<PaymentTransaction, 'id' | 'createdAt'>): PaymentTransaction {
    const booking = this.getBookingById(data.bookingId);
    if (!booking) {
      throw new Error('Associated booking not found.');
    }

    if (data.amount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }

    const currentReceived = booking.payment.amountReceived || 0;
    const remainingBalance = Math.max(0, booking.totalBookingAmount - currentReceived);

    if (data.amount > remainingBalance) {
      throw new Error(
        `Payment amount of PKR ${data.amount.toLocaleString()} exceeds remaining balance of PKR ${remainingBalance.toLocaleString()}.`
      );
    }

    const newReceived = currentReceived + data.amount;
    const isFullyPaid = newReceived >= booking.totalBookingAmount;

    const newTx: PaymentTransaction = {
      ...data,
      id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };

    const allTx = this.getTransactions();
    allTx.unshift(newTx);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(allTx));

    // Update Booking Financial Status
    booking.payment.amountReceived = newReceived;
    booking.payment.status = isFullyPaid ? 'Paid' : 'Paid';
    if (data.paymentMethod === 'Cash' || data.paymentMethod === 'Bank Transfer') {
      booking.payment.method = data.paymentMethod;
    }
    booking.payment.paymentDate = data.paymentDate || new Date().toISOString().split('T')[0];
    booking.payment.notes = isFullyPaid
      ? `Full payment verified (${data.paymentMethod})`
      : `Partial payment received (Remaining: PKR ${(booking.totalBookingAmount - newReceived).toLocaleString()})`;

    booking.auditTrail.push({
      timestamp: new Date().toISOString(),
      action: `Payment Recorded: PKR ${data.amount.toLocaleString()}`,
      actor: data.recordedBy || 'Admin',
      note: `Method: ${data.paymentMethod}${data.referenceNumber ? ` · Ref: ${data.referenceNumber}` : ''} · Remaining: PKR ${(booking.totalBookingAmount - newReceived).toLocaleString()}`
    });

    this.saveBooking(booking);
    notifyUpdate();
    return newTx;
  },

  deleteTransaction(id: string): void {
    const transactions = this.getTransactions().filter((tx) => tx.id !== id);
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    notifyUpdate();
  },

  // 2. Expenses
  getExpenses(): Expense[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(INITIAL_EXPENSES));
        return INITIAL_EXPENSES;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_EXPENSES;
    }
  },

  getExpenseById(id: string): Expense | undefined {
    return this.getExpenses().find((e) => e.id === id);
  },

  saveExpense(expense: Expense): void {
    const expenses = this.getExpenses();
    const index = expenses.findIndex((e) => e.id === expense.id);
    if (index >= 0) {
      expenses[index] = { ...expense, updatedAt: new Date().toISOString() };
    } else {
      expenses.unshift({
        ...expense,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    notifyUpdate();
  },

  deleteExpense(id: string): void {
    const expenses = this.getExpenses().filter((e) => e.id !== id);
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    notifyUpdate();
  },

  // 3. Refunds
  getRefunds(): Refund[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.REFUNDS);
      if (!data) {
        localStorage.setItem(STORAGE_KEYS.REFUNDS, JSON.stringify(INITIAL_REFUNDS));
        return INITIAL_REFUNDS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_REFUNDS;
    }
  },

  recordRefund(data: Omit<Refund, 'id' | 'createdAt'>): Refund {
    const booking = this.getBookingById(data.bookingId);
    if (!booking) {
      throw new Error('Associated booking not found.');
    }

    if (data.amount <= 0) {
      throw new Error('Refund amount must be greater than zero.');
    }

    const currentReceived = booking.payment.amountReceived || 0;
    if (data.amount > currentReceived) {
      throw new Error(
        `Refund amount of PKR ${data.amount.toLocaleString()} cannot exceed total payments received of PKR ${currentReceived.toLocaleString()}.`
      );
    }

    const newRefund: Refund = {
      ...data,
      id: `rfd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };

    const refunds = this.getRefunds();
    refunds.unshift(newRefund);
    localStorage.setItem(STORAGE_KEYS.REFUNDS, JSON.stringify(refunds));

    if (data.status === 'Completed') {
      const updatedReceived = Math.max(0, currentReceived - data.amount);
      booking.payment.amountReceived = updatedReceived;
      if (updatedReceived === 0) {
        booking.payment.status = 'Unpaid';
      }
      booking.payment.notes = `Refund of PKR ${data.amount.toLocaleString()} processed (${data.reason})`;

      booking.auditTrail.push({
        timestamp: new Date().toISOString(),
        action: `Refund Issued: PKR ${data.amount.toLocaleString()}`,
        actor: data.recordedBy || 'Admin',
        note: `Reason: ${data.reason} · Method: ${data.paymentMethod}`
      });

      this.saveBooking(booking);
    }

    notifyUpdate();
    return newRefund;
  },

  deleteRefund(id: string): void {
    const refunds = this.getRefunds().filter((r) => r.id !== id);
    localStorage.setItem(STORAGE_KEYS.REFUNDS, JSON.stringify(refunds));
    notifyUpdate();
  },

  // 4. Trip Profit and Loss
  getTripProfitLoss(tripId?: string): TripProfitLoss[] {
    const trips = this.getTrips();
    const bookings = this.getBookings();
    const transactions = this.getTransactions();
    const expenses = this.getExpenses();
    const refunds = this.getRefunds().filter((r) => r.status === 'Completed');

    const targetTrips = tripId ? trips.filter((t) => t.id === tripId) : trips;

    return targetTrips.map((trip) => {
      const tripBookings = bookings.filter(
        (b) => b.tripId === trip.id && b.bookingStatus !== 'Cancelled'
      );

      const totalBookingValue = tripBookings.reduce(
        (acc, curr) => acc + (curr.totalBookingAmount || 0),
        0
      );

      // Total payments recorded for this trip's bookings
      const tripBookingIds = new Set(tripBookings.map((b) => b.id));
      const tripTransactions = transactions.filter((tx) => tripBookingIds.has(tx.bookingId));
      const totalCollected = tripTransactions.reduce((acc, curr) => acc + curr.amount, 0);

      const outstandingBalance = Math.max(0, totalBookingValue - totalCollected);

      // Expenses linked to this trip
      const tripExpenses = expenses.filter((e) => e.tripId === trip.id);
      const totalExpenses = tripExpenses.reduce((acc, curr) => acc + curr.amount, 0);
      const paidExpenses = tripExpenses
        .filter((e) => e.isPaid)
        .reduce((acc, curr) => acc + curr.amount, 0);
      const unpaidExpenses = tripExpenses
        .filter((e) => !e.isPaid)
        .reduce((acc, curr) => acc + curr.amount, 0);

      // Refunds for this trip
      const tripRefunds = refunds.filter((r) => tripBookingIds.has(r.bookingId));
      const totalRefunds = tripRefunds.reduce((acc, curr) => acc + curr.amount, 0);

      const estimatedProfit = totalBookingValue - totalExpenses;
      const netCashProfit = totalCollected - paidExpenses - totalRefunds;

      const isReconciled =
        trip.isFinanciallyReconciled ??
        (trip.status === 'Completed' && unpaidExpenses === 0 && outstandingBalance === 0);

      return {
        tripId: trip.id,
        tripTitle: trip.title,
        departureDate: trip.departureDate,
        status: trip.status,
        totalSeats: trip.totalSeats,
        bookedSeats: trip.bookedSeats,
        totalBookingValue,
        totalCollected,
        outstandingBalance,
        totalExpenses,
        paidExpenses,
        unpaidExpenses,
        totalRefunds,
        estimatedProfit,
        netCashProfit,
        isReconciled
      };
    });
  },

  toggleTripReconciliation(tripId: string): boolean {
    const trip = this.getTripById(tripId);
    if (!trip) return false;
    const current = trip.isFinanciallyReconciled ?? false;
    trip.isFinanciallyReconciled = !current;
    trip.reconciledAt = !current ? new Date().toISOString() : undefined;
    this.saveTrip(trip);
    return trip.isFinanciallyReconciled;
  },

  // 5. Finance Overview Metrics
  getFinanceOverview(): FinanceOverviewStats {
    const transactions = this.getTransactions();
    const expenses = this.getExpenses();
    const refunds = this.getRefunds().filter((r) => r.status === 'Completed');
    const bookings = this.getBookings().filter((b) => b.bookingStatus !== 'Cancelled');

    const totalPaymentsCollected = transactions.reduce((acc, tx) => acc + tx.amount, 0);
    const totalExpensesRecorded = expenses.reduce((acc, exp) => acc + exp.amount, 0);
    const paidExpenses = expenses.filter((e) => e.isPaid).reduce((acc, exp) => acc + exp.amount, 0);
    const unpaidExpenses = expenses.filter((e) => !e.isPaid).reduce((acc, exp) => acc + exp.amount, 0);
    const totalRefunds = refunds.reduce((acc, rfd) => acc + rfd.amount, 0);

    const totalBookingValue = bookings.reduce((acc, b) => acc + (b.totalBookingAmount || 0), 0);
    const outstandingCustomerPayments = Math.max(0, totalBookingValue - totalPaymentsCollected);

    const netCashDifference = totalPaymentsCollected - paidExpenses - totalRefunds;
    const estimatedTotalProfit = totalBookingValue - totalExpensesRecorded;

    // Monthly Financial Breakdown
    const monthlyMap = new Map<string, { income: number; expenses: number; refunds: number }>();

    transactions.forEach((tx) => {
      const ym = tx.paymentDate ? tx.paymentDate.substring(0, 7) : '2026-11';
      const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
      existing.income += tx.amount;
      monthlyMap.set(ym, existing);
    });

    expenses.forEach((exp) => {
      const ym = exp.date ? exp.date.substring(0, 7) : '2026-11';
      const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
      existing.expenses += exp.amount;
      monthlyMap.set(ym, existing);
    });

    refunds.forEach((rfd) => {
      const ym = rfd.date ? rfd.date.substring(0, 7) : '2026-11';
      const existing = monthlyMap.get(ym) || { income: 0, expenses: 0, refunds: 0 };
      existing.refunds += rfd.amount;
      monthlyMap.set(ym, existing);
    });

    const monthlyBreakdown: MonthlyFinancialSummary[] = Array.from(monthlyMap.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([ym, data]) => {
        const [year, monthNum] = ym.split('-');
        const dateObj = new Date(Number(year), Number(monthNum) - 1, 1);
        const monthLabel = dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        return {
          month: monthLabel,
          yearMonth: ym,
          income: data.income,
          expenses: data.expenses,
          refunds: data.refunds,
          netCash: data.income - data.expenses - data.refunds
        };
      });

    return {
      totalPaymentsCollected,
      totalExpensesRecorded,
      paidExpenses,
      unpaidExpenses,
      outstandingCustomerPayments,
      totalRefunds,
      netCashDifference,
      estimatedTotalProfit,
      monthlyBreakdown
    };
  },

  // Compute Dashboard Metrics
  getDashboardStats() {
    const trips = this.getTrips();
    const bookings = this.getBookings();

    const todayStr = new Date().toISOString().split('T')[0];

    const totalTrips = trips.length;
    const upcomingTrips = trips.filter(
      (t) => t.status === 'Published' && (!t.departureDate || t.departureDate >= todayStr)
    ).length;

    const totalBookings = bookings.length;
    const pendingBookings = bookings.filter((b) => b.bookingStatus === 'Pending').length;
    const confirmedBookings = bookings.filter((b) => b.bookingStatus === 'Confirmed').length;
    const cancelledBookings = bookings.filter((b) => b.bookingStatus === 'Cancelled').length;

    const totalRevenue = bookings
      .filter((b) => b.payment.status === 'Paid')
      .reduce((acc, curr) => acc + (curr.payment.amountReceived || curr.totalBookingAmount || 0), 0);

    return {
      totalTrips,
      upcomingTrips,
      totalBookings,
      pendingBookings,
      confirmedBookings,
      cancelledBookings,
      totalRevenue,
      formattedRevenue: `PKR ${totalRevenue.toLocaleString()}`
    };
  }
};

// React Hooks
export function useTrips() {
  const [trips, setTrips] = useState<Trip[]>(() => store.getTrips());

  useEffect(() => {
    const handler = () => setTrips(store.getTrips());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return trips;
}

export function useBookings() {
  const [bookings, setBookings] = useState<Booking[]>(() => store.getBookings());

  useEffect(() => {
    const handler = () => setBookings(store.getBookings());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return bookings;
}

export function useSettings() {
  const [settings, setSettings] = useState<CompanySettings>(() => store.getSettings());

  useEffect(() => {
    const handler = () => setSettings(store.getSettings());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return settings;
}

export function useDashboardStats() {
  const [stats, setStats] = useState(() => store.getDashboardStats());

  useEffect(() => {
    const handler = () => setStats(store.getDashboardStats());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return stats;
}

export function useFinanceOverview() {
  const [finance, setFinance] = useState<FinanceOverviewStats>(() => store.getFinanceOverview());

  useEffect(() => {
    const handler = () => setFinance(store.getFinanceOverview());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return finance;
}

export function useTransactions() {
  const [transactions, setTransactions] = useState<PaymentTransaction[]>(() =>
    store.getTransactions()
  );

  useEffect(() => {
    const handler = () => setTransactions(store.getTransactions());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return transactions;
}

export function useExpenses() {
  const [expenses, setExpenses] = useState<Expense[]>(() => store.getExpenses());

  useEffect(() => {
    const handler = () => setExpenses(store.getExpenses());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return expenses;
}

export function useRefunds() {
  const [refunds, setRefunds] = useState<Refund[]>(() => store.getRefunds());

  useEffect(() => {
    const handler = () => setRefunds(store.getRefunds());
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, []);

  return refunds;
}

export function useTripProfitLoss(tripId?: string) {
  const [pl, setPl] = useState<TripProfitLoss[]>(() => store.getTripProfitLoss(tripId));

  useEffect(() => {
    const handler = () => setPl(store.getTripProfitLoss(tripId));
    window.addEventListener(UPDATE_EVENT, handler);
    return () => window.removeEventListener(UPDATE_EVENT, handler);
  }, [tripId]);

  return pl;
}
