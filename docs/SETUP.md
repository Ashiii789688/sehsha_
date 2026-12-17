# Setup

You need [Node.js](https://nodejs.org) 22 or newer and a free [Supabase](https://supabase.com)
project.

## 1. The database

**Already have the SEHSHA database?** (set up for the earlier version of the site) Skip to
step 2. Your products, orders and admin login stay as they are. After the new site is live,
run [`supabase/cleanup-old-backend.sql`](../supabase/cleanup-old-backend.sql) once to remove
the old database functions. Do not run it earlier: the old website depends on them.

**Starting a new one** (about 10 minutes):

1. Create a new project at [supabase.com](https://supabase.com). Note the database password.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](../supabase/schema.sql) and press
   **Run**. This creates the tables, the photo storage, the categories, the 14 starting
   products and the home page words and pictures.
3. Open **Authentication > Users > Add user**. Enter your email and a strong password
   (tick "Auto confirm user").
4. Make that user an admin. In the SQL Editor run this, with your email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

5. Turn off public sign-ups: **Authentication > Sign In / Providers > Allow new users to sign up**.

## 2. Connect the website

Copy `.env.example` to a new file named `.env.local` and fill in the three values:

| Setting                    | Where to find it in Supabase                       |
| -------------------------- | -------------------------------------------------- |
| `SUPABASE_URL`             | Project Settings > API                             |
| `SUPABASE_PUBLISHABLE_KEY` | Project Settings > API (publishable or `anon` key) |
| `DATABASE_URL`             | **Connect** button > **Transaction pooler** > URI  |

In `DATABASE_URL`, replace `[YOUR-PASSWORD]` with your database password. If you have
forgotten it: **Project Settings > Database > Reset database password**. A password with
characters such as `@ : / ? #` must be URL-encoded, so letters and numbers are easiest.

`DATABASE_URL` gives full access to the database. Never commit `.env.local`, never send it to
anyone, and **never** put the `secret` / `service_role` key in this project.

## 3. Run it

```sh
npm i
npm run dev
```

Open http://localhost:3000. The admin panel is at `/admin`.

## 4. Publish on Vercel

1. Push this project to your GitHub repository.
2. In Vercel choose **Add New > Project** and import it (or open the existing project).
3. Under **Settings > Environment Variables** add the same three settings.
4. Deploy. Every later push to `main` publishes again.

If you had the earlier version on Vercel, add the three settings **before** you push, and the
old `VITE_` settings can then be removed. For speed, choose a function region near your
database (**Settings > Functions**).

## Check after publishing

- [ ] The home page shows your products.
- [ ] Sign in at `/admin`.
- [ ] Place a test order; it appears under **Admin > Orders**. Cancel and delete it.
- [ ] Send a custom request with a photo; the photo opens under **Custom Requests**.
- [ ] Ask a question on **Ask us**, reply under **Admin > Queries**, and see the reply.
- [ ] Add a product with a photo; it appears in the shop.
- [ ] Join the newsletter; the email appears under **Subscribers**.
