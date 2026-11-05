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
  BookOpen,
  Clock,
  ArrowRight,
  Flame,
} from 'lucide-react';

interface HostelCardProps {
  hostel: Hostel;
  onBookClick: (hostel: Hostel) => void;
  onViewDetailsClick: (hostel: Hostel) => void;
}

const AMENITY_ICON_MAP: Record<string, { label: string; icon: React.ReactNode }> = {
  wifi: { label: 'Fiber WiFi', icon: <Wifi className="w-3.5 h-3.5" /> },
  ac: { label: 'AC', icon: <Wind className="w-3.5 h-3.5" /> },
  laundry: { label: 'Laundry', icon: <Shirt className="w-3.5 h-3.5" /> },
  mess: { label: 'Mess Meals', icon: <Utensils className="w-3.5 h-3.5" /> },
  power_backup: { label: '24/7 Power', icon: <Zap className="w-3.5 h-3.5" /> },
  study_lounge: { label: 'Study Room', icon: <BookOpen className="w-3.5 h-3.5" /> },
  geyser: { label: 'Winter Geyser', icon: <Flame className="w-3.5 h-3.5" /> },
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
    <article className="group bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden">
      {/* 16:10 Photo Header */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
        <img
          src={hostel.images[activeImageIndex] || fallbackImage}
          alt={hostel.name}
          onError={(e) => {
            (e.target as HTMLImageElement).src = fallbackImage;
          }}
          className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
          loading="lazy"
        />

        {/* Top Badges Bar */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="flex flex-wrap gap-1.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 text-white shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Stay
            </span>
            {hostel.badges.includes('female_only') && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-900 text-white shadow-xs">
                Girls Only
              </span>
            )}
            <span className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-white/95 text-slate-800 backdrop-blur-xs shadow-xs">
              ₹0 Brokerage
            </span>
          </div>

          {/* Favorite Toggle Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFavorited(!isFavorited);
            }}
            aria-label="Save to favorites"
            className="pointer-events-auto w-8 h-8 rounded-full bg-white/95 backdrop-blur-xs flex items-center justify-center text-slate-600 hover:text-rose-500 shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-accent-coral"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                isFavorited ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
              }`}
            />
          </button>
        </div>

        {/* Curfew & Room Status Pill */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
          <div className="bg-slate-900/85 backdrop-blur-xs text-white text-xs font-semibold px-2.5 py-1 rounded-md flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-300" />
            <span>{hostel.curfew.split('(')[0].trim()}</span>
          </div>
          <div className="bg-white/90 backdrop-blur-xs text-slate-900 text-xs font-semibold px-2 py-1 rounded-md">
            {hostel.availableBeds} beds left
          </div>
        </div>

        {/* Multi-image indicator dots */}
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
                  activeImageIndex === idx ? 'w-3 bg-white' : 'bg-white/60'
                }`}
                aria-label={`View photo ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Card Content Area */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Rating and Reviews */}
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-1 text-sm font-semibold text-slate-900">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-xs">
                <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                {hostel.rating.toFixed(1)}
              </span>
              <span className="text-slate-500 font-normal text-xs">({hostel.reviewCount} student reviews)</span>
            </div>
            <span className="text-xs font-semibold text-slate-500">{hostel.city}</span>
          </div>

          {/* Hostel Name */}
          <h3 className="text-base font-semibold text-slate-900 mt-1 line-clamp-1">
            {hostel.name}
          </h3>

          {/* Campus proximity & area */}
          <div className="flex items-center gap-1 text-sm font-normal text-slate-500 mt-0.5 mb-3">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{hostel.distanceToCampus}</span>
          </div>

          {/* Practical Food & Electricity Details */}
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 mb-3 space-y-1">
            <div className="flex items-center gap-1.5 truncate">
              <Utensils className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{hostel.messInfo}</span>
            </div>
            <div className="flex items-center gap-1.5 truncate text-slate-500">
              <Zap className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{hostel.electricity}</span>
            </div>
          </div>

          {/* Key Amenities */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {hostel.amenities.slice(0, 4).map((amenity) => {
              const def = AMENITY_ICON_MAP[amenity];
              if (!def) return null;
              return (
                <span
                  key={amenity}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold"
                >
                  {def.icon}
                  {def.label}
                </span>
              );
            })}
            {hostel.amenities.length > 4 && (
              <span className="text-xs text-slate-400 font-normal self-center">
                +{hostel.amenities.length - 4} more
              </span>
            )}
          </div>
        </div>

        {/* Pricing & Actions */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs text-slate-400 font-normal block">Rent from</span>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-semibold text-slate-900">
                ₹{hostel.startingPrice.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-slate-500 font-normal">/{hostel.priceUnit}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetailsClick(hostel)}
              className="px-3 py-2 text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none"
            >
              Details
            </button>
            <button
              type="button"
              onClick={() => onBookClick(hostel)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-accent-coral hover:bg-accent-coral-hover rounded-xl shadow-xs shadow-accent-coral/25 active:scale-98 transition-all focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2"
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
