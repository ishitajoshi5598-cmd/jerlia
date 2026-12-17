-- Fill "The story" descriptions for the seeded rings.
-- Safe by design: a row is only updated when its description is empty, or
-- still matches the original one-line seed text. Any admin edit is preserved.
UPDATE "Product" SET "description" = 'A single diamond sits at the centre of a slim 18K yellow gold band, held high to catch the light with every gesture. Clean lines and a classic solitaire setting make it a ring to reach for today and treasure for years. Designed to be worn, loved, and kept.'
WHERE "slug" = 'aurora-solitaire-diamond-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A timeless solitaire with a brilliant diamond set on a refined yellow gold band.');

UPDATE "Product" SET "description" = 'A diamond sits at the heart of a delicate halo in luminous 18K white gold. The surrounding stones widen the sparkle without crowding your finger, giving a classic silhouette a little extra glow. A ring for marking an ordinary day or a once-in-a-lifetime one.'
WHERE "slug" = 'luna-halo-diamond-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A luminous halo of stones frames the center diamond for extra sparkle.');

UPDATE "Product" SET "description" = 'A rich green emerald is framed by vintage-inspired detailing in warm 14K rose gold. The softly ornate setting gives the ring an heirloom feel while keeping it comfortable for everyday wear. A quiet, romantic choice for someone who loves pieces with a story.'
WHERE "slug" = 'evelyn-vintage-emerald-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'Vintage-inspired detailing embraces a rich emerald in warm rose gold.');

UPDATE "Product" SET "description" = 'A deep blue sapphire rests inside a fine halo on a platinum band. The cool tones and delicate framing make the ring feel polished and composed, whether worn alone or beside a band. A modern heirloom with a calm, confident presence.'
WHERE "slug" = 'celeste-sapphire-halo-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A deep blue sapphire surrounded by a delicate halo on a platinum band.');

UPDATE "Product" SET "description" = 'A clean 14K yellow gold band, polished to a soft shine and shaped for easy everyday wear. Its simple profile stacks beautifully with other rings and looks just as complete on its own. The kind of piece that becomes part of your daily ritual.'
WHERE "slug" = 'aria-classic-band-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A clean, polished band crafted for everyday elegance.');

UPDATE "Product" SET "description" = 'A slender 14K white gold ring dotted with petite diamonds, designed to sit lightly beside its companions. Wear it alone for a little shimmer or layer it with your favourite bands for an effortless stack. Small enough to feel delicate, bright enough to notice.'
WHERE "slug" = 'nova-stackable-diamond-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A slender stackable ring with petite diamonds for effortless layering.');

UPDATE "Product" SET "description" = 'A vivid ruby solitaire set on a warm 18K rose gold band. The bold red centre gives the classic solitaire silhouette a confident, romantic edge. A ring for marking a moment that deserves a little colour.'
WHERE "slug" = 'rosie-ruby-solitaire-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A vivid ruby solitaire that brings a bold pop of color to any look.');

UPDATE "Product" SET "description" = 'A sleek 18K yellow gold band accented with emerald stones for a subtle sweep of green. Its low, comfortable profile makes it easy to wear every day, while the stones add quiet interest up close. A refined take on the classic band.'
WHERE "slug" = 'ivy-emerald-band-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A sleek band accented with emerald stones for a subtle statement.');

UPDATE "Product" SET "description" = 'Ornate vintage-inspired milgrain detailing frames a diamond centrepiece in platinum. The fine texture and cool metal give the ring an antique character with a crisp, polished finish. Made for anyone drawn to old-world romance.'
WHERE "slug" = 'opalina-vintage-diamond-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'Ornate vintage milgrain work highlights a sparkling diamond centerpiece.');

UPDATE "Product" SET "description" = 'A calm, elegant sapphire solitaire set in cool 18K white gold. The uncluttered setting lets the deep blue stone take centre stage, with a slender band that feels light on the hand. Understated, timeless, and easy to love.'
WHERE "slug" = 'serene-sapphire-solitaire-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A calm, elegant sapphire solitaire set in cool white gold.');

UPDATE "Product" SET "description" = 'A delicate 14K rose gold band designed to stack beautifully with the rings you already love. Its soft blush tone and slim profile make it an easy layering piece, or a sweet standalone ring. A small everyday pleasure.'
WHERE "slug" = 'petal-rose-gold-stackable-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A delicate rose gold ring designed to stack beautifully with your favorites.');

UPDATE "Product" SET "description" = 'A minimalist sterling silver band with a smooth, comfortable fit. Its clean profile works with everything from a stacked set to a single, simple ring. Everyday elegance, made to be lived in.'
WHERE "slug" = 'mira-silver-band-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A minimalist sterling silver band with a smooth, comfortable fit.');

UPDATE "Product" SET "description" = 'A radiant diamond halo ring in warm 18K yellow gold, designed to catch the light from every angle. The framed centre and bright band bring a soft glow to the hand, day or evening. A classic made for a new beginning.'
WHERE "slug" = 'dawn-diamond-halo-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A radiant diamond halo ring that catches the light from every angle.');

UPDATE "Product" SET "description" = 'A romantic vintage setting showcases a glowing ruby in 14K yellow gold. Delicate detailing around the stone gives the ring depth and warmth, with a silhouette that feels collected rather than new. A ring to wear and pass on.'
WHERE "slug" = 'ember-ruby-vintage-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A romantic vintage setting showcases a glowing ruby in yellow gold.');

UPDATE "Product" SET "description" = 'A slim platinum stackable ring with a crisp, modern finish. Wear it solo for a clean metallic line or add it to a stack for a cool, collected look. Quietly versatile, and made for everyday.'
WHERE "slug" = 'frost-platinum-stackable-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A slim platinum stackable ring with a crisp, modern finish.');

UPDATE "Product" SET "description" = 'A striking emerald solitaire set on a luminous 18K white gold band. The rich green centre is held simply, letting the colour and depth of the stone take centre stage. A refined ring for someone who loves a little colour with their classics.'
WHERE "slug" = 'noor-emerald-solitaire-ring'
  AND ("description" IS NULL OR btrim("description") = '' OR "description" = 'A striking emerald solitaire set on a luminous white gold band.');
