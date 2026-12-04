export interface BankDetails {
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban?: string;
  instructions?: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  introduction: string;
  contactEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  officeAddress: string;
  socialLinks: {
    instagram: string;
    facebook: string;
    youtube: string;
    twitter: string;
  };
  bankDetails?: BankDetails;
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'Northbound by HBR',
  tagline: 'Premier Touring Agency & Curated Expeditions',
  introduction:
    'Book your expedition in minutes, cherish the memories for a lifetime. Handcrafted journeys through the Karakoram, Himalayas, and Hindu Kush.',
  contactEmail: 'contact@northbound.pk',
  supportPhone: '+92 51 2894567',
  whatsappNumber: '+92 300 8504321',
  officeAddress: 'Executive Tower 4th Floor, Blue Area, Islamabad, Pakistan',
  socialLinks: {
    instagram: 'https://instagram.com/northbound.pk',
    facebook: 'https://facebook.com/northboundhbr',
    youtube: 'https://youtube.com/@northboundexpeditions',
    twitter: 'https://twitter.com/northboundpk'
  },
  bankDetails: {
    bankName: 'Meezan Bank Limited',
    accountTitle: 'Northbound by HBR',
    accountNumber: '0123-4567890-1',
    iban: 'PK00MEZN0000000000000000',
    instructions: 'Include your NB-YYYY-XXXX booking reference in the IBFT remarks and upload your receipt.'
  }
};
