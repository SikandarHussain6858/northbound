import type { Trip } from '../src/types/trip.js';
import type { Booking } from '../src/types/booking.js';

export const SEED_TRIPS: Trip[] = [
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
    bookedSeats: 2,
    spotsLeft: 10,
    badge: 'Filling Fast',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    image: 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/9b93e.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80'
    ],
    description:
      'Experience northern Pakistan’s golden autumn season as poplar and apricot trees turn amber across the Hunza Valley beneath Rakaposhi and Ultar Sar.',
    highlights: [
      'Golden poplar foliage across Karimabad & Altit / Baltit Forts',
      'Attabad Lake boating & Passu suspension bridge crossing',
      'High altitude drive to Khunjerab Pass (Pakistan-China border at 4,693m)'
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
        options: [
          'No, I will bring my own gear',
          'Sleeping bag required (+PKR 1,500)',
          'Trekking poles required (+PKR 800)',
          'Both required'
        ]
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
    bookedSeats: 1,
    spotsLeft: 9,
    badge: 'Guaranteed Departure',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    image: 'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/f23d0.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80'
    ],
    description:
      'Witness snow-covered sand dunes of the world’s highest cold desert, frozen Kachura lakes, and serene heritage fort palaces in Baltistan.',
    highlights: [
      'Snow-dusted dunes of Katpana Cold Desert & Lower Kachura Resort',
      'Upper Kachura Lake frozen vistas & heritage tour of Shigar Fort',
      'Stargazing under crisp Himalayan winter skies in heated luxury glamping'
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
    bookedSeats: 2,
    spotsLeft: 6,
    badge: 'Limited Seats',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    image: 'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/6194b.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?auto=format&fit=crop&w=800&q=80'
    ],
    description:
      'An iconic alpine adventure featuring the thrilling Raikhot gorge 4x4 ride and cozy wooden cabins facing Nanga Parbat’s colossal 8,126m Killer Mountain face.',
    highlights: [
      'Thrilling 4x4 mountain jeep ride through the iconic Raikhot Gorge',
      'Cozy log-cabin stays facing the colossal 8,126m Killer Mountain face',
      'Pine forest trek to Beyal Camp and German Viewpoint glacier field'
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
    bookedSeats: 0,
    spotsLeft: 12,
    badge: 'Early Bird Pricing',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
    fallbackImage: '/assets/2e30a.png',
    additionalImages: [
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80'
    ],
    description:
      'Dense virgin deodar forests, roaring glacial streams, and an unforgettable mountain hike to the turquoise bowl of Katora Lake in Upper Dir.',
    highlights: [
      'Dense virgin deodar pine forests along the raging Panjkora River',
      'Guided wilderness trek to the emerald bowl of Katora Lake (3,500m)',
      'Traditional campfire barbecue nights under starry Hindukush skies'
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
    excluded: ['Personal camping gear', 'Snacks and soft drinks'],
    instructions: [
      'Waterproof boots and rain poncho recommended.',
      'No cell coverage in inner forest beyond Thal village.'
    ],
    status: 'Published',
    createdAt: '2026-10-12T10:00:00Z',
    updatedAt: '2026-11-15T12:00:00Z'
  }
];

export const SEED_BOOKINGS: Booking[] = [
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
