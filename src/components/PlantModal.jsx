import { useState } from 'react';
import { X, Sun, Droplets, PawPrint, Plus, CheckCircle2 } from 'lucide-react';
import DirhamPrice from './DirhamPrice';
import { getPlantCarePoints } from '../lib/plantCare';

export default function PlantModal({ plant, onClose, onAdd, showPrices = true }) {
  const variants = plant.size_variants?.length
    ? plant.size_variants
    : [{ label: 'Standard Pot', price: plant.base_price_aed }];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [imgIdx, setImgIdx] = useState(0);
  const chosen = variants[selectedIdx] || variants[0];
  const images = plant.image_urls?.length ? plant.image_urls : ['/logo.png'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-[#E2D9C8] max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-60 sm:h-68 bg-[#EFEAE1]">
          <img
            src={images[imgIdx] || images[0]}
            alt={plant.common_name}
            onError={(e) => {
              e.currentTarget.src = '/logo.png';
              e.currentTarget.className = 'w-full h-full object-contain p-8 opacity-40';
            }}
            className="w-full h-full object-cover"
          />
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 flex gap-1.5 bg-black/45 px-2 py-1 rounded-full">
              {images.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setImgIdx(idx)}
                  aria-label={`Photo ${idx + 1}`}
                  className={`w-2.5 h-2.5 rounded-full cursor-pointer transition ${
                    idx === imgIdx ? 'bg-white scale-110' : 'bg-white/50 hover:bg-white/80'
                  }`}
                />
              ))}
            </div>
          )}
          <button
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-[#1C2822] flex items-center justify-center shadow hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="absolute bottom-3 left-3 px-3 py-1 rounded-full text-xs font-medium bg-[#1B4332]/90 text-white">
            {plant.category}
          </span>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif text-2xl font-bold text-[#1C2822]">{plant.common_name}</h3>
              {plant.arabic_name && (
                <span className="text-sm text-[#52796F] font-medium" dir="rtl">
                  {plant.arabic_name}
                </span>
              )}
            </div>
            {plant.scientific_name && (
              <p className="text-xs italic text-[#6B726E]">{plant.scientific_name}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F4EF] text-[#1C2822] border border-[#E2D9C8]">
              <Sun className="w-3.5 h-3.5 text-amber-600" /> {plant.sunlight}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F4EF] text-[#1C2822] border border-[#E2D9C8]">
              <Droplets className="w-3.5 h-3.5 text-sky-600" /> {plant.water_needs} Water
            </span>
            {plant.pet_friendly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                <PawPrint className="w-3.5 h-3.5" /> Pet-Friendly
              </span>
            )}
          </div>

          <p className="text-sm text-[#45524B] leading-relaxed">{plant.description}</p>

          <div className="bg-[#F7F4EF] rounded-2xl p-4 border border-[#E2D9C8] space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#52796F]">
              Dubai Care &amp; Requirements
            </h4>
            <ul className="space-y-1.5 text-xs text-[#1C2822]">
              {getPlantCarePoints(plant).map((pt) => (
                <li key={pt.label} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1B4332] shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold">{pt.label}:</strong> {pt.value}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#52796F] mb-2">
              Select Size
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {variants.map((v, idx) => (
                <button
                  key={v.label}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm transition cursor-pointer ${
                    idx === selectedIdx
                      ? 'border-[#1B4332] bg-[#1B4332]/5 font-semibold text-[#1B4332]'
                      : 'border-[#E2D9C8] hover:border-[#52796F]'
                  }`}
                >
                  <span className="truncate pr-2">{v.label}</span>
                  {showPrices && <DirhamPrice amount={v.price} className="font-semibold shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onAdd(plant, chosen);
              onClose();
            }}
            className="w-full py-3.5 rounded-xl bg-[#1B4332] hover:bg-[#23533E] text-white font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showPrices ? (
              <>
                Add to Quote — <DirhamPrice amount={chosen.price} />
              </>
            ) : (
              'Add to Quote Inquiry'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
