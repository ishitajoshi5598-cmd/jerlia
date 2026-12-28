-- Add the new categories safely. Never touches products, orders, or existing
-- category rows beyond making sure the Rings category declares RING sizing.
INSERT INTO "Category" ("name", "slug", "sizeType") VALUES
  ('Rings', 'rings', 'RING'),
  ('Wedding rings', 'wedding-rings', 'RING'),
  ('Necklaces', 'necklaces', 'CHAIN_LENGTH'),
  ('Earrings', 'earrings', 'NONE')
ON CONFLICT ("slug") DO NOTHING;

UPDATE "Category" SET "sizeType" = 'RING' WHERE "slug" = 'rings' AND "sizeType" <> 'RING';
UPDATE "Category" SET "sizeType" = 'RING' WHERE "slug" = 'wedding-rings' AND "sizeType" <> 'RING';
UPDATE "Category" SET "sizeType" = 'CHAIN_LENGTH' WHERE "slug" = 'necklaces' AND "sizeType" <> 'CHAIN_LENGTH';
UPDATE "Category" SET "sizeType" = 'NONE' WHERE "slug" = 'earrings' AND "sizeType" <> 'NONE';
