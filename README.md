# SEHSHA

A modest-wear boutique with cart, cash-on-delivery checkout, custom stitching requests,
customer questions and replies, and an admin panel.

**Built with:** React 19, TypeScript, TanStack Start, Tailwind CSS 4, Supabase (PostgreSQL,
login, storage).

## Practice mode (current)

With no `.env` file the whole site works on **mock data** saved in the browser: shop, cart,
checkout, custom orders and the admin panel at `/admin` (the demo login is filled in).
Add the two Supabase values to `.env` to switch to the real database. No code changes.

```sh
npm i
npm run dev          # development
npm run start:local  # production build on http://localhost:3000
npm test             # cart and form tests
npm run test:db      # database rules tests
```

- User guide with pictures: `/guide` on the website
- [Setup](docs/SETUP.md): connect the database and publish
- [How to explain it](docs/EXPLAIN.md): features, structure, common questions
