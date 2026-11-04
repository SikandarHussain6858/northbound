import React, { useState } from 'react';
import { Hostel } from '../data/mockHostels';
import {
  Star,
  MapPin,
  Wifi,
  Wind,
  Shirt,
  Utensils,
  ShieldCheck,
  Heart,
  Zap,
  Dumbbell,
  BookOpen,
  ArrowRight,
} from 'lucide-react';

interface HostelCardProps {
  hostel: Hostel;
  onBookClick: (hostel: Hostel) => void;
  onViewDetailsClick: (hostel: Hostel) => void;
}

const AMENITY_ICON_MAP: Record<string, { label: string; icon: React.ReactNode }> = {
  wifi: { label: 'WiFi', icon: <Wifi className="w-3.5 h-3.5" /> },
  ac: { label: 'AC', icon: <Wind className="w-3.5 h-3.5" /> },
  laundry: { label: 'Laundry', icon: <Shirt className="w-3.5 h-3.5" /> },
  mess: { label: 'Meals', icon: <Utensils className="w-3.5 h-3.5" /> },
  power_backup: { label: 'Power', icon: <Zap className="w-3.5 h-3.5" /> },
  gym: { label: 'Gym', icon: <Dumbbell className="w-3.5 h-3.5" /> },
  study_lounge: { label: 'Study', icon: <BookOpen className="w-3.5 h-3.5" /> },
};

export const HostelCard: React.FC<HostelCardProps> = ({
  hostel,
  onBookClick,
  onViewDetailsClick,
}) => {
  const [isFavorited, setIsFavorited] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const fallbackImage = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80';

  return (
    <article className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-slate-300 transition-all duration-200 flex flex-col overflow-hidden">
      {/* 16:10 Photo Header */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={hostel.images[activeImageIndex] || fallbackImage}
          alt={hostel.name}
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImage;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Top Badges Bar */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="flex flex-wrap gap-1.5">
            {hostel.badges.includes('verified') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-md">
                <ShieldCheck className="w-3.5 h-3.5" />
                Verified Stay
              </span>
            )}
            {hostel.badges.includes('top_rated') && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500 text-slate-900 shadow-md">
                <Star className="w-3 h-3 fill-slate-900" />
                Top Rated
              </span>
            )}
            {hostel.badges.includes('female_only') && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-pink-600 text-white shadow-md">
                Girls Only
              </span>
            )}
          </div>

          {/* Favorite Toggle Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFavorited(!isFavorited);
            }}
            aria-label="Save to favorites"
            className="pointer-events-auto w-9 h-9 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-slate-700 hover:text-accent-coral shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-accent-coral"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isFavorited ? 'fill-accent-coral text-accent-coral' : 'text-slate-600'
              }`}
            />
          </button>
        </div>

        {/* Bed Availability Tag */}
        <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-md">
          {hostel.availableBeds} beds remaining
        </div>

        {/* Multi-image indicators if multiple exist */}
        {hostel.images.length > 1 && (
          <div className="absolute bottom-3 right-3 flex gap-1">
            {hostel.images.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex(idx);
                }}
                className={`w-1.5 h-1.5 rounded-full transition-all ${
                  activeImageIndex === idx ? 'w-4 bg-white' : 'bg-white/60'
                }`}
                aria-label={`View photo ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Card Content Area */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Rating and Reviews */}
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {hostel.rating.toFixed(1)}
              </span>
              <span className="text-slate-400 font-normal">({hostel.reviewCount} reviews)</span>
            </div>
            <span className="text-xs font-semibold text-slate-500">{hostel.city}</span>
          </div>

          {/* Hostel Name */}
          <h3 className="text-lg font-bold text-slate-900 group-hover:text-accent-coral transition-colors line-clamp-1">
            {hostel.name}
          </h3>

          {/* Location details */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1 mb-3">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{hostel.distanceToCampus}</span>
          </div>

          {/* Amenity Badges */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {hostel.amenities.slice(0, 4).map((amenity) => {
              const def = AMENITY_ICON_MAP[amenity];
              if (!def) return null;
              return (
                <span
                  key={amenity}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
                >
                  {def.icon}
                  {def.label}
                </span>
              );
            })}
            {hostel.amenities.length > 4 && (
              <span className="text-[11px] text-slate-400 font-medium self-center">
                +{hostel.amenities.length - 4} more
              </span>
            )}
          </div>
        </div>

        {/* Pricing and Action Buttons Bar */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <span className="text-[11px] text-slate-400 uppercase font-semibold block">Starts at</span>
            <div className="flex items-baseline gap-1">
              <span className="text-lg sm:text-xl font-extrabold text-slate-900">
                ₹{hostel.startingPrice.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-slate-500 font-medium">/{hostel.priceUnit}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetailsClick(hostel)}
              className="px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none"
            >
              View Details
            </button>
            <button
              type="button"
              onClick={() => onBookClick(hostel)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-accent-coral hover:bg-accent-coral-hover rounded-xl shadow-md shadow-accent-coral/20 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2"
            >
              <span>Book Bed</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
