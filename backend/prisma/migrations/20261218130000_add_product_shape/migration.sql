-- Add optional diamond shape to products. Existing products keep NULL until edited.
CREATE TYPE "Shape" AS ENUM (
  'ROUND',
  'OVAL',
  'PEAR',
  'EMERALD',
  'RADIANT',
  'MARQUISE',
  'CUSHION',
  'ELONGATED_CUSHION',
  'ELONGATED_HEXAGON',
  'PRINCESS',
  'ASSCHER',
  'TOI_ET_MOI'
);

ALTER TABLE "Product" ADD COLUMN "shape" "Shape";
