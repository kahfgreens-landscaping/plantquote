const SUNLIGHT_TIPS = {
  'Full Dubai Sun': '6+ hrs direct sun daily; tolerates 45°C+ summer heat',
  'Partial Shade': 'Morning sun or dappled pergola light; avoid harsh afternoon glare',
  'Shaded Balcony': 'Bright indirect light; ideal for covered balconies & north-facing terraces',
};

const WATER_TIPS = {
  Low: 'Water 1–2× per week once established; drought-resilient',
  Moderate: 'Water 3–4× per week in summer; keep soil lightly moist, well-drained',
};

const SPACE_TIPS = {
  balcony: 'Compact rootball & wind-tolerant for high-rise balconies',
  backyard: 'Suited for ground planting or large villa courtyard planters',
  both: 'Versatile — thrives in balcony containers and villa garden beds',
};

export function getPlantCarePoints(plant) {
  return [
    {
      label: 'Sunlight',
      value: `${plant.sunlight} — ${SUNLIGHT_TIPS[plant.sunlight] || 'Adaptable to UAE light'}`,
    },
    {
      label: 'Watering',
      value: `${plant.water_needs} — ${WATER_TIPS[plant.water_needs] || 'Standard UAE watering'}`,
    },
    {
      label: 'Space Fit',
      value: SPACE_TIPS[plant.space_fit] || 'Suitable for Dubai outdoor spaces',
    },
    {
      label: 'Pet Safety',
      value: plant.pet_friendly
        ? 'Pet-Friendly — non-toxic around cats & dogs'
        : 'Ornamental — keep out of reach of pets',
    },
  ];
}
