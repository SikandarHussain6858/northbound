import React from 'react';
import { CATEGORIES, HostelCategory } from '../data/mockHostels';
import { Sparkles, GraduationCap, Backpack, HeartHandshake, Lock, Laptop } from 'lucide-react';

interface CategoryFiltersProps {
  activeCategory: HostelCategory;
  onSelectCategory: (category: HostelCategory) => void;
  filteredCount?: number;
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
  filteredCount,
}) => {
  return (
    <section className="w-full py-6 bg-surface-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              Curated by Resident Lifestyle
            </h2>
            <p className="text-sm font-normal text-slate-500">
              Filter student campus dorms, quiet study PGs, or social backpacker hubs
            </p>
          </div>
          {typeof filteredCount === 'number' && (
            <div className="text-xs font-semibold text-slate-500 self-start sm:self-auto">
              <span>{filteredCount} verified properties available</span>
            </div>
          )}
        </div>

        {/* Scrollable Filter Chips Container */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                <span className={isActive ? 'text-white' : 'text-slate-400'}>
                  {CATEGORY_ICONS[cat.id]}
                </span>
                <span>{cat.label}</span>

                {/* Accent Dot for Active State as strictly allowed by UI-SPEC */}
                {isActive && (
                  <span className="w-2 h-2 rounded-full bg-accent-coral" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
