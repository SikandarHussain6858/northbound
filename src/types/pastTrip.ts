export interface PastTrip {
  id: string;
  title: string;
  location: string;
  dateLabel: string;
  summary: string;
  coverImage: string;
  galleryImages: string[];
  reelUrl?: string;
  participantsCount?: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}
