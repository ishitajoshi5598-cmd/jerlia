INSERT INTO "Category" ("name", "slug", "sizeType") VALUES ('Bracelets', 'bracelets', 'NONE') ON CONFLICT ("slug") DO NOTHING;
