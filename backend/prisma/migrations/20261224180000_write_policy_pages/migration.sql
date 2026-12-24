-- Replaces the five policy outlines with full draft text for legal review.
-- Pages the owner has already rewritten are left alone. The text matches
-- src/lib/policyDrafts.ts (checked by policies.test.ts).

UPDATE "PolicyPage"
SET "description" = 'Where we ship, what it costs and how long it takes.', "content" = $policy$[DRAFT - REVIEW WITH LAWYER]

## Where we ship

Jerlia rings are made in India and shipped to addresses in the United States only.

## Shipping cost and import duty

Shipping is a flat fee per order. US import duty is charged at checkout too. You see both amounts before you pay, and they are part of your order total.

You should not have to pay import duty again on delivery. If the courier asks you for duty, contact us before you pay and we will sort it out.

## When your ring ships

- Rings in stock: the ring page shows the dispatch estimate.
- Made-to-order rings: we usually make the ring in about 15 days. The ring page shows the estimate for that ring.
- Delivery usually takes 7 to 10 business days after dispatch.

Times are counted from the day your payment is confirmed. They are estimates, and customs checks can add time.

## If we are running late

If we cannot dispatch your ring by the date we gave you, we will email you with the reason and a new date. You can agree to wait, or cancel for a full refund that includes shipping and import duty.

If the new date is more than 30 days after the first one, or we cannot give a date, we will cancel the order and refund you in full unless you tell us you want to wait. We send refunds for late orders within 7 working days of the cancellation.

## Tracking

We email you when your ring ships, with the courier's tracking details. You can also follow each step on your private order page. Anyone with the link to that page can open it, so keep it to yourself.

## Lost or damaged parcels

Every parcel is insured, and your ring is our responsibility until it is delivered to you. If it does not arrive, or arrives damaged, contact us as soon as you can, ideally within 7 days of the delivery date. Keep the packaging and send us photos of any damage. We will send a replacement or refund you in full.

## Wrong address or missed delivery

Check your address before you pay. If it is wrong, contact us straight away. We can change it until the ring is dispatched.

If a parcel comes back to us because the address was wrong or nobody accepted it, we will contact you. We can send it again once you have paid the new shipping cost.$policy$, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'shipping' AND "content" LIKE '%This is a draft outline only, not finished legal wording.%';

UPDATE "PolicyPage"
SET "description" = 'Cancelling an order, returning a ring and getting your money back.', "content" = $policy$[DRAFT - REVIEW WITH LAWYER]

## Cancelling an order

You can cancel any order within 24 hours of paying and get a full refund. Contact us with your order number.

After 24 hours, you can still cancel a ring that was in stock until we dispatch it. We cannot cancel a made-to-order or engraved ring once we have started making it, unless we are running late. Our Shipping page explains your choices if we are late.

## Returning a ring that was in stock

You can return a ring that was in stock when you ordered it, for any reason, within 14 days of delivery. The ring must be:

- unworn, and not resized, engraved or altered
- in its original box, with its certificate if it came with one

## Rings we cannot take back

We make these for you alone, so we cannot take them back because you changed your mind:

- made-to-order rings
- engraved rings
- rings resized or altered after delivery

This does not apply if the ring is faulty, damaged or not what you ordered.

## Faulty, damaged or wrong rings

Contact us within 30 days of delivery with your order number and photos. We will pay for the return and repair the ring, replace it or refund you in full, including shipping and import duty. This covers every ring, including made-to-order and engraved ones.

It does not cover normal wear, accidents, or work done by another jeweller.

## How to return a ring

1. Contact us with your order number and the reason. Please do not send a ring before we reply.
2. We will send you the return address and the customs wording to put on the parcel.
3. Send the ring with a tracked and insured service, and keep the receipt.

If you changed your mind, you pay for return shipping and the ring is your responsibility until it reaches us.

## Refunds

We check the ring when it arrives and refund you within 10 days. The money goes back to the payment method you used. Your bank may take a few more days to show it.

If you changed your mind, we refund the price of the ring. We do not refund the original shipping fee or the import duty, because both have already been spent on your delivery.

## Ring size

Use our ring size guide before you order. If your ring does not fit, contact us. Some rings can be resized and some cannot. We will tell you if yours can be, and what it costs, before we do anything.

## Your legal rights

You may have other rights under the law where you live. Nothing on this page takes them away.$policy$, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'returns' AND "content" LIKE '%This is a draft outline only, not finished legal wording.%';

UPDATE "PolicyPage"
SET "description" = 'How to reach us about an order, a ring or your data.', "content" = $policy$[DRAFT - REVIEW WITH LAWYER]

## Email us

[ADD: customer support email address]

We aim to reply within 2 business days. We are open [ADD: days and hours, with the time zone].

## About an order

Please include:

- your order number, which starts with JER
- the name on the order
- photos, if something is damaged or wrong

Never send card details by email. We will not ask for them.

To check progress, open the private link in your order email or use Track order.

## Before you buy

Ask us about sizes, stones, metals or delivery dates before you order. It is much easier to change a ring before we make it.

## Complaints

If we have not solved a problem, email us with "Complaint" in the subject line and your order number. [ADD: name of the person who handles complaints] will look at it.

## Privacy requests

To see, correct or delete the information we hold about you, email us with "Privacy" in the subject line.

## Business details

[ADD: legal business name]
[ADD: full business address, India]$policy$, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'contact' AND "content" LIKE '%This is a draft outline only, not finished legal wording.%';

UPDATE "PolicyPage"
SET "description" = 'The agreement between you and Jerlia when you use this site or buy a ring.', "content" = $policy$[DRAFT - REVIEW WITH LAWYER]

## Who we are

This website is run by [ADD: legal business name], [ADD: full business address, India]. "Jerlia", "we" and "us" mean that business. "You" means the person using the site or placing an order.

These terms apply when you use this site or buy from us. Our Shipping, Returns and Privacy pages are part of them.

## Who can order

You must be at least 18 and give a delivery address in the United States. You do not need an account.

## Your order

Placing an order and paying is your offer to buy. We accept it when we email you to say the order is accepted. Until then there is no contract to sell you the ring.

If we cannot accept your order, for example because a stone is no longer available or the price shown was clearly a mistake, we will tell you and refund everything you paid.

We hold a ring for 30 minutes while you pay. If payment does not go through in that time, the order is cancelled.

## Prices and payment

Prices are in US dollars. Checkout shows the ring price, any options, shipping and import duty before you pay. The price you pay is the one shown when you place the order, even if we change our prices later.

Razorpay processes payments. We never see or store your full card number. Your bank may charge its own fees for paying a business abroad.

## Our rings

Every ring is finished by hand, so small differences from the photos are normal. Colours can look different on different screens.

Stone sizes in millimetres are estimates from typical proportions. Carat weight can vary slightly from stone to stone. Each ring page tells you the metal and stone.

You are responsible for choosing your ring size. Our size guide helps, but on-screen measuring is not exact. A local jeweller can measure you more precisely.

## Engraving

Check your engraving before you order, because we engrave exactly what you type. We may refuse text that is offensive or breaks the law or someone else's rights. If we do, we will offer you a change or a refund.

## Delivery, cancellations and returns

The Shipping page covers delivery and delays. The Returns page covers cancellations, returns and refunds. The ring becomes yours, and your responsibility, when it is delivered to you.

## Using this site

You may use this site to browse and buy for yourself. Please do not break its security, overload it, copy it in bulk or use it for fraud.

The Jerlia name, text, drawings and photos belong to us or to people who let us use them. Please ask before using them.

## Our responsibility to you

If we break these terms, we are responsible for losses that were a predictable result. As far as the law allows, the most we will pay is the amount you paid for the order, and we are not responsible for indirect losses.

We are not responsible for delays caused by things we cannot control, such as customs, strikes or severe weather. You can still cancel a late order as the Shipping page explains.

Some states do not allow these limits, so they may not apply to you. Nothing here limits responsibility that the law does not let us limit.

## Law and disputes

Please contact us first, so we can try to fix the problem.

[ADD: which law applies and where disputes are decided. Your lawyer should write this.]

You keep any consumer protection rights you have in the state where you live.

## Changes

We may update these terms. The version on this page when you place an order applies to that order.

## Contact

Our Contact page explains how to reach us.$policy$, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'terms' AND "content" LIKE '%This is a draft outline only, not finished legal wording.%';

UPDATE "PolicyPage"
SET "description" = 'What we collect, why we need it and the choices you have.', "content" = $policy$[DRAFT - REVIEW WITH LAWYER]

## In short

We collect what we need to make, deliver and support your order. We do not sell your information, and we do not use advertising trackers.

[ADD: legal business name], [ADD: full business address, India] is responsible for your information.

## What we collect

- Your order: name, email, phone, delivery address, what you bought, ring size and any engraving.
- Your payment: whether it went through, and Razorpay's reference numbers. We do not receive your full card number.
- Our newsletter, if you join: your email address, when you joined and the wording you agreed to.
- Your messages to us.
- Photos of your ring being made, if we add them to your order.
- Technical logs: our server records details such as IP address and pages requested, to keep the site secure and fix faults. New entries replace old ones.

## Why we use it

- To take payment, make and deliver your ring, and answer you.
- To send emails about your order.
- To send the newsletter, only if you joined it.
- To prevent fraud and misuse.
- To keep the tax, export and accounting records the law requires.

## Who we share it with

- Razorpay, which processes your payment under its own privacy policy.
- The courier, and customs in India and the United States.
- The companies that host our website and send our emails.
- Our accountants and advisers, and public authorities when the law requires it.

They get only what they need for that job. We do not sell your information or share it for advertising.

## Cookies and browser storage

We do not set advertising or tracking cookies. Your browser stores a few things on your own device so the site works, such as your bag and the ring size you saved. Clearing your browser data removes them.

Razorpay's payment window may set its own cookies when you pay.

## Counting visits

We count visits without cookies. We store the day, the page and a scrambled code that changes every day. The visit counter does not store your IP address or browser details, and we do not use it to identify you.

We do not follow you across other websites, and no other company tracks you here for advertising. Because of that, the site works the same way if your browser sends a "Do Not Track" signal.

## How long we keep it

- Orders and invoices: [ADD: number of years, confirmed by your CA], because tax and export law requires it.
- Newsletter: until you ask us to stop.
- Messages: as long as we need them to help you.

## Where it is kept

We are in India, and our hosting and email companies may be in other countries. Your information will be handled outside the United States, where privacy laws may be different.

## Keeping it safe

We limit who can see orders. Your order page has a private link, so please do not share it. No website is completely secure. If a breach affects you, we will tell you when the law requires it.

## Your choices

You can ask us to:

- show you the information we hold about you
- correct it
- delete it, except records the law makes us keep
- stop sending you the newsletter

Use the details on our Contact page. We may ask for your order number to check it is you. We aim to answer within 30 days, and we will not treat you differently for asking.

## Children

This site is for adults. We do not knowingly collect information from children under 13. If you think a child has sent us information, contact us and we will delete it.

## Changes

If we change this policy, we will put the new version here with a new date. If the change is important, we will also email customers it affects.$policy$, "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'privacy' AND "content" LIKE '%This is a draft outline only, not finished legal wording.%';
