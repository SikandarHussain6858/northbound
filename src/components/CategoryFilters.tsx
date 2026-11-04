import React from 'react';
import { CATEGORIES, HostelCategory } from '../data/mockHostels';
import { Sparkles, GraduationCap, Backpack, HeartHandshake, Lock, Laptop } from 'lucide-react';

interface CategoryFiltersProps {
  activeCategory: HostelCategory;
  onSelectCategory: (category: HostelCategory) => void;
}

const CATEGORY_ICONS: Record<HostelCategory, React.ReactNode> = {
  all: <Sparkles className="w-4 h-4" />,
  student: <GraduationCap className="w-4 h-4" />,
  backpacker: <Backpack className="w-4 h-4" />,
  female_only: <HeartHandshake className="w-4 h-4" />,
  private: <Lock className="w-4 h-4" />,
  coworking: <Laptop className="w-4 h-4" />,
};

export const CategoryFilters: React.FC<CategoryFiltersProps> = ({
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <div className="w-full py-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between pb-2 mb-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Explore by Accommodation Type
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Filter curated stays tailored to your lifestyle and budget
            </p>
          </div>
        </div>

        {/* Scrollable Filter Chips Container */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-3 pt-1 scrollbar-none no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`group flex items-center gap-2 px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2 ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                    : 'bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <span className={isActive ? 'text-accent-coral' : 'text-slate-400 group-hover:text-slate-600'}>
                  {CATEGORY_ICONS[cat.id]}
                </span>
                <span>{cat.label}</span>

                {/* Accent Dot for Active State as required by UI-SPEC */}
                {isActive && (
                  <span className="w-2 h-2 rounded-full bg-accent-coral animate-pulse" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
