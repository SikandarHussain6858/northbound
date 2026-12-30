import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { AppDatabase } from '../db.js';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';

export interface BoardingPassTraveler {
  name: string;
  email?: string;
  phoneNumber?: string;
  index: number;
  total: number;
}

export async function generateBoardingPassPdf(
  booking: Booking,
  trip?: Trip | null,
  traveler?: BoardingPassTraveler
): Promise<Buffer> {
  if (booking.bookingStatus !== 'Confirmed') {
    throw new Error('Boarding passes can only be generated for Confirmed bookings.');
  }

  const tripName = trip?.title || booking.tripTitle;
  const destination = trip?.destination || trip?.location || 'Northern Pakistan';
  const departureDate = trip?.departureDate || 'TBD';
  const returnDate = trip?.returnDate || 'TBD';

  const travelerName = traveler?.name?.trim() || booking.customerName;
  const travelerEmail = traveler?.email?.trim() || booking.email;
  const travelerPhone = traveler?.phoneNumber?.trim() || booking.phoneNumber;
  const isGroupPass = Boolean(traveler && traveler.total > 1);

  const qrPayload = JSON.stringify({
    issuer: 'Northbound by HBR',
    bookingId: booking.bookingReference,
    participant: travelerName,
    ...(isGroupPass ? { traveler: `${traveler!.index + 1}/${traveler!.total}` } : {}),
    trip: tripName,
    destination,
    departureDate,
    returnDate,
    status: 'CONFIRMED'
  });

  const qrBuffer = await QRCode.toBuffer(qrPayload, {
    type: 'png',
    width: 180,
    margin: 1,
    color: {
      dark: '#0F162A',
      light: '#FFFFFF'
    }
  });

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 40,
      info: {
        Title: `Northbound Boarding Pass - ${booking.bookingReference}`,
        Author: 'Northbound by HBR',
        Subject: `Expedition Boarding Pass for ${travelerName}`
      }
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const pageWidth = doc.page.width;
    const cardX = 40;
    const cardY = 48;
    const cardW = pageWidth - 80;
    const cardH = 490;

    // Outer card shadow/border
    doc
      .roundedRect(cardX, cardY, cardW, cardH, 16)
      .fillAndStroke('#FFFFFF', '#CBD5E1');

    // Top Navy Header Band
    doc
      .save()
      .roundedRect(cardX, cardY, cardW, 108, 16)
      .clip();
    doc.rect(cardX, cardY, cardW, 108).fill('#0F162A');
    doc.restore();

    // Square off bottom corners of header band
    doc.rect(cardX, cardY + 92, cardW, 16).fill('#0F162A');

    // Brand Title
    doc
      .fillColor('#94A3B8')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('NORTHBOUND BY HBR  ·  EXPEDITION BOARDING PASS', cardX + 32, cardY + 24, {
        characterSpacing: 1.5
      });

    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text(tripName, cardX + 32, cardY + 46, {
        width: cardW - 250,
        ellipsis: true
      });

    // Confirmed Status Pill in Header
    const pillW = 130;
    const pillH = 30;
    const pillX = cardX + cardW - pillW - 32;
    const pillY = cardY + 38;
    doc.roundedRect(pillX, pillY, pillW, pillH, 15).fill('#059669');
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('CONFIRMED', pillX, pillY + 9, {
        width: pillW,
        align: 'center'
      });

    // Left/Main Content Area
    const contentY = cardY + 132;
    const leftX = cardX + 32;
    const col2X = leftX + 250;
    const dividerX = cardX + cardW - 235;

    // Row 1: Participant & Booking ID
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('PARTICIPANT FULL NAME', leftX, contentY);
    doc
      .fillColor('#0F162A')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(travelerName, leftX, contentY + 15, { width: 230 });

    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('UNIQUE BOOKING ID', col2X, contentY);
    doc
      .fillColor('#0F162A')
      .font('Courier-Bold')
      .fontSize(18)
      .text(booking.bookingReference, col2X, contentY + 15);

    // Row 2: Destination & Participants
    const row2Y = contentY + 72;
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('DESTINATION', leftX, row2Y);
    doc
      .fillColor('#0F162A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(destination, leftX, row2Y + 15, { width: 230 });

    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('PARTY SIZE & AMOUNT', col2X, row2Y);
    doc
      .fillColor('#0F162A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(
        isGroupPass
          ? `Traveler ${traveler!.index + 1} of ${traveler!.total}  ·  Group Booking`
          : `${booking.numberOfParticipants} ${booking.numberOfParticipants === 1 ? 'Participant' : 'Participants'}  ·  ${booking.formattedAmount}`,
        col2X,
        row2Y + 15,
        { width: 260 }
      );

    // Row 3: Departure Date & Return Date
    const row3Y = row2Y + 70;
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('DEPARTURE DATE', leftX, row3Y);
    doc
      .fillColor('#0F162A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(departureDate, leftX, row3Y + 15);

    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('RETURN DATE', col2X, row3Y);
    doc
      .fillColor('#0F162A')
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(returnDate, col2X, row3Y + 15);

    // Row 4: Contact & Status box
    const row4Y = row3Y + 72;
    doc
      .roundedRect(leftX, row4Y, dividerX - leftX - 24, 62, 10)
      .fillAndStroke('#F8FAFC', '#E2E8F0');
    doc
      .fillColor('#475569')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('VERIFIED TRAVELER CONTACT', leftX + 16, row4Y + 14);
    doc
      .fillColor('#0F162A')
      .font('Helvetica')
      .fontSize(11)
      .text(`${travelerEmail}   |   ${travelerPhone}`, leftX + 16, row4Y + 32, {
        width: dividerX - leftX - 56
      });

    // Vertical Dashed Perforation Line
    doc
      .save()
      .moveTo(dividerX, cardY + 124)
      .lineTo(dividerX, cardY + cardH - 24)
      .dash(5, { space: 5 })
      .strokeColor('#CBD5E1')
      .lineWidth(1.5)
      .stroke()
      .restore();

    // Right Stub: QR Verification
    const stubCenterX = dividerX + (cardX + cardW - dividerX) / 2;
    doc
      .fillColor('#64748B')
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('SCAN FOR VERIFICATION', dividerX + 16, contentY, {
        width: cardX + cardW - dividerX - 32,
        align: 'center'
      });

    doc.image(qrBuffer, stubCenterX - 75, contentY + 24, {
      width: 150,
      height: 150
    });

    doc
      .fillColor('#0F162A')
      .font('Courier-Bold')
      .fontSize(12)
      .text(booking.bookingReference, dividerX + 16, contentY + 188, {
        width: cardX + cardW - dividerX - 32,
        align: 'center'
      });

    doc
      .fillColor('#047857')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text('STATUS: CONFIRMED', dividerX + 16, contentY + 210, {
        width: cardX + cardW - dividerX - 32,
        align: 'center'
      });

    doc
      .fillColor('#64748B')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        'Present this pass (digital or printed) along with your original CNIC / Passport at departure.',
        dividerX + 20,
        contentY + 240,
        {
          width: cardX + cardW - dividerX - 40,
          align: 'center'
        }
      );

    // Footer Bar
    doc
      .fillColor('#94A3B8')
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Issued by Northbound by HBR  ·  Generated ${new Date().toISOString().split('T')[0]}`,
        leftX,
        cardY + cardH - 30
      );

    doc.end();
  });
}

export async function getOrCreateBoardingPassPdf(
  db: AppDatabase,
  booking: Booking,
  trip?: Trip | null,
  participantIndex = 0
): Promise<{ fileId: string; filename: string; buffer: Buffer }> {
  if (booking.bookingStatus !== 'Confirmed') {
    throw new Error('Boarding passes are only available for Confirmed bookings.');
  }

  const participantCount = booking.participants?.length || 0;
  const total = Math.max(1, participantCount || booking.numberOfParticipants || 1);
  const safeIndex = participantIndex >= 0 && participantIndex < participantCount ? participantIndex : 0;
  const participant = participantCount > 0 ? booking.participants[safeIndex] : undefined;

  const traveler: BoardingPassTraveler = {
    name: participant?.name?.trim() || booking.customerName,
    email: participant?.email?.trim() || booking.email,
    phoneNumber: participant?.phoneNumber?.trim() || booking.phoneNumber,
    index: safeIndex,
    total
  };

  const isLead = safeIndex === 0;
  const filename = isLead
    ? `boarding-pass-${booking.bookingReference}.pdf`
    : `boarding-pass-${booking.bookingReference}-traveler-${safeIndex + 1}.pdf`;
  const fileId = isLead ? `bp_${booking.id}` : `bp_${booking.id}_p${safeIndex + 1}`;

  const lookupId = isLead && booking.boardingPassFileId ? booking.boardingPassFileId : fileId;
  if ((isLead && booking.boardingPassFileId) || !isLead) {
    const existing = await db.get<{ data: Uint8Array | ArrayBuffer }>(
      "SELECT data FROM media_files WHERE id = ? AND bucket = 'boarding_passes'",
      lookupId
    );
    if (existing?.data) {
      const buffer =
        existing.data instanceof ArrayBuffer
          ? Buffer.from(existing.data)
          : Buffer.from(existing.data);
      return { fileId: lookupId, filename, buffer };
    }
  }

  const buffer = await generateBoardingPassPdf(booking, trip, traveler);
  const now = new Date().toISOString();

  await db.run(
    `
    INSERT OR REPLACE INTO media_files (id, bucket, filename, mime_type, data, size_bytes, created_at)
    VALUES (?, 'boarding_passes', ?, 'application/pdf', ?, ?, ?)
  `,
    fileId,
    filename,
    buffer,
    buffer.length,
    now
  );

  if (isLead) {
    await db.run(
      'UPDATE bookings SET boarding_pass_file_id = ? WHERE id = ?',
      fileId,
      booking.id
    );
  }

  return { fileId, filename, buffer };
}
