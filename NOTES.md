# Thought process

## Design direction
I wanted the shop to feel young and loud, not like a plain template. I used a violet, pink and lime palette, a hero banner with floating product photos, a scrolling offer strip, chunky pill buttons with a press effect, and a different colour tile behind each product photo. Everything reflows from 360px to 1440px. Buttons are at least 44px tall, form fields have labels, keyboard focus is visible, and animations stop for people who prefer reduced motion.

## Key decisions
- **Plain HTML, CSS and JavaScript.** No framework or build step, so it is easy to run, deploy and read.
- **Hash routing** (#/bag, #/checkout) to switch between the five screens on one page.
- **One totals function.** Every screen reads prices from it, so the bag, coupons, checkout and success screen always match.
- **State in localStorage**, so the bag and coupon survive a refresh. Card details are never saved.
- **Coupons check themselves.** Each one is available or unavailable with a reason, only one applies at a time, and an invalid one is dropped if the bag changes.
- **Mock payments.** There is a processing state, double clicks are blocked, and `fail@upi` shows the failure and retry path.
- **Real product photos** come from a free mock API. Prices are converted to rupees at a rate of 85.

## Trade-offs
- Without a framework, each screen is redrawn by hand. That is simple, but it would become hard to manage in a larger app.
- Products depend on a public API, so there is an error message and retry button if it is down.
- Payment is fake and runs only in the browser.
- The bag is stored per browser, not per account.

## With more time
- Add the remaining nice-to-haves: wishlist, loading skeletons, image swipe, undo on remove, expandable coupon terms, copy code, delivery slots and receipt download.
- Write automated tests for price and coupon rules.
- Split `app.js` into smaller files, one per screen.
- Add a real backend and payment provider.
