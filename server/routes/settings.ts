import { Router } from 'express';
import type { AppDatabase, DbExecutor } from '../db.js';
import { createRequireAdminAuth } from '../middleware/auth.js';
import { SEED_COMPANY_SETTINGS } from '../seedData.js';
import type { CompanySettings, BankDetails } from '../../src/types/settings.js';

interface CompanySettingsRow {
  id: string;
  company_name: string;
  tagline: string;
  introduction: string;
  contact_email: string;
  support_phone: string;
  whatsapp_number: string;
  office_address: string;
  social_links_json: string;
  bank_details_json: string;
  updated_at: string;
}

export async function getCompanySettings(db: DbExecutor): Promise<CompanySettings> {
  const row = await db.get<CompanySettingsRow>('SELECT * FROM company_settings WHERE id = ?', 'default');

  if (!row) {
    return SEED_COMPANY_SETTINGS;
  }

  let socialLinks = SEED_COMPANY_SETTINGS.socialLinks;
  try {
    socialLinks = { ...SEED_COMPANY_SETTINGS.socialLinks, ...JSON.parse(row.social_links_json || '{}') };
  } catch {
    // Fallback to defaults
  }

  let bankDetails: BankDetails | undefined = SEED_COMPANY_SETTINGS.bankDetails;
  try {
    const parsed = JSON.parse(row.bank_details_json || '{}') as Partial<BankDetails>;
    bankDetails = {
      bankName: parsed.bankName || SEED_COMPANY_SETTINGS.bankDetails?.bankName || 'Meezan Bank Limited',
      accountTitle: parsed.accountTitle || SEED_COMPANY_SETTINGS.bankDetails?.accountTitle || 'Northbound by HBR',
      accountNumber: parsed.accountNumber || SEED_COMPANY_SETTINGS.bankDetails?.accountNumber || '',
      iban: parsed.iban || SEED_COMPANY_SETTINGS.bankDetails?.iban || '',
      instructions: parsed.instructions || SEED_COMPANY_SETTINGS.bankDetails?.instructions || ''
    };
  } catch {
    // Fallback to defaults
  }

  return {
    companyName: row.company_name,
    tagline: row.tagline,
    introduction: row.introduction,
    contactEmail: row.contact_email,
    supportPhone: row.support_phone,
    whatsappNumber: row.whatsapp_number,
    officeAddress: row.office_address,
    socialLinks,
    bankDetails
  };
}

export function createPublicSettingsRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const full = await getCompanySettings(db);
      res.json({
        settings: {
          companyName: full.companyName,
          tagline: full.tagline,
          introduction: full.introduction,
          contactEmail: full.contactEmail,
          supportPhone: full.supportPhone,
          whatsappNumber: full.whatsappNumber,
          officeAddress: full.officeAddress,
          socialLinks: full.socialLinks
        }
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createAdminSettingsRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(createRequireAdminAuth(db));

  router.get('/', async (_req, res, next) => {
    try {
      res.json({ settings: await getCompanySettings(db) });
    } catch (err) {
      next(err);
    }
  });

  router.put('/', async (req, res, next) => {
    try {
      const body = req.body ?? {};
      const existing = await getCompanySettings(db);

    const companyName =
      typeof body.companyName === 'string' ? body.companyName.trim() : existing.companyName;
    const contactEmail =
      typeof body.contactEmail === 'string' ? body.contactEmail.trim() : existing.contactEmail;

    if (!companyName || !contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({ error: 'Valid company name and contact email are required.' });
      return;
    }

    const tagline = typeof body.tagline === 'string' ? body.tagline.trim() : existing.tagline;
    const introduction =
      typeof body.introduction === 'string' ? body.introduction.trim() : existing.introduction;
    const supportPhone =
      typeof body.supportPhone === 'string' ? body.supportPhone.trim() : existing.supportPhone;
    const whatsappNumber =
      typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : existing.whatsappNumber;
    const officeAddress =
      typeof body.officeAddress === 'string' ? body.officeAddress.trim() : existing.officeAddress;

    const rawSocial = body.socialLinks ?? {};
    const socialLinks = {
      instagram:
        typeof rawSocial.instagram === 'string'
          ? rawSocial.instagram.trim()
          : existing.socialLinks.instagram,
      facebook:
        typeof rawSocial.facebook === 'string'
          ? rawSocial.facebook.trim()
          : existing.socialLinks.facebook,
      youtube:
        typeof rawSocial.youtube === 'string'
          ? rawSocial.youtube.trim()
          : existing.socialLinks.youtube,
      twitter:
        typeof rawSocial.twitter === 'string'
          ? rawSocial.twitter.trim()
          : existing.socialLinks.twitter
    };

    const rawBank = body.bankDetails ?? {};
    const bankDetails: BankDetails = {
      bankName:
        typeof rawBank.bankName === 'string'
          ? rawBank.bankName.trim()
          : existing.bankDetails?.bankName || '',
      accountTitle:
        typeof rawBank.accountTitle === 'string'
          ? rawBank.accountTitle.trim()
          : existing.bankDetails?.accountTitle || '',
      accountNumber:
        typeof rawBank.accountNumber === 'string'
          ? rawBank.accountNumber.trim()
          : existing.bankDetails?.accountNumber || '',
      iban:
        typeof rawBank.iban === 'string'
          ? rawBank.iban.trim()
          : existing.bankDetails?.iban || '',
      instructions:
        typeof rawBank.instructions === 'string'
          ? rawBank.instructions.trim()
          : existing.bankDetails?.instructions || ''
    };

      const now = new Date().toISOString();
      await db.run(
        `
        INSERT INTO company_settings (
          id, company_name, tagline, introduction, contact_email, support_phone,
          whatsapp_number, office_address, social_links_json, bank_details_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          company_name = excluded.company_name,
          tagline = excluded.tagline,
          introduction = excluded.introduction,
          contact_email = excluded.contact_email,
          support_phone = excluded.support_phone,
          whatsapp_number = excluded.whatsapp_number,
          office_address = excluded.office_address,
          social_links_json = excluded.social_links_json,
          bank_details_json = excluded.bank_details_json,
          updated_at = excluded.updated_at
      `,
        'default',
        companyName,
        tagline,
        introduction,
        contactEmail,
        supportPhone,
        whatsappNumber,
        officeAddress,
        JSON.stringify(socialLinks),
        JSON.stringify(bankDetails),
        now
      );

      res.json({ settings: await getCompanySettings(db) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
