# SEHSHA

A modest-wear boutique with cart, cash-on-delivery checkout, custom stitching requests,
customer questions and replies, and an admin panel.

**Built with:** Next.js 16 (React 19, TypeScript), Tailwind CSS 4, PostgreSQL on Supabase
(database, sign-in and photo storage).

```sh
npm i
npm run dev      # development, http://localhost:3000
npm run build    # production build
npm start        # run the production build
npm test         # tests (they use an in-memory database, no setup needed)
```

The site needs three settings in `.env.local` before it can run; see [Setup](docs/SETUP.md).

- User guide with pictures: `/guide` on the website
- [Setup](docs/SETUP.md): connect the database and publish
- [How to explain it](docs/EXPLAIN.md): features, how it works, common questions
