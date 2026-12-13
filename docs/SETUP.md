# Setup

You need [Node.js](https://nodejs.org) 22 or newer.

## Now: practice with mock data (no account needed)

Run `npm i`, then `npm run dev`. Everything works, including `/admin` with the demo login
`admin@sehsha.test` / `demo1234` (filled in for you).

The data is saved **in that one browser only**: an order placed on a phone does not show up
in the admin panel on a laptop. **Reset sample data** in the admin panel starts again.
The demo login gives no real security.

Do the steps below when everything is final.

## 1. Create the database (once, about 10 minutes)

1. Create a free account and a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](../supabase/schema.sql) and press **Run**.
   This creates the tables, the access rules, the photo storage, the categories, the 14 starting products and the home page words and
   pictures. Afterwards you change any of them in the admin panel.
3. Open **Authentication > Users > Add user**. Enter your email and a strong password
   (tick "Auto confirm user").
4. Make that user an admin. In the SQL Editor run this, with your email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

5. Turn off public sign-ups: **Authentication > Sign In / Providers > Allow new users to sign up**.

## 2. Connect the website

Copy `.env.example` to a new file named `.env` and fill it in from
**Project Settings > API** in Supabase:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
```

Only use the **publishable** (or `anon`) key. It is meant to be public; the database rules
protect the data. **Never** put the `secret` / `service_role` key in this project.

## 3. Run it

| What                              | Command               | Address               |
| --------------------------------- | --------------------- | --------------------- |
| Install (first time)              | `npm i`               |                       |
| Development                       | `npm run dev`         | shown in the terminal |
| Production build on your computer | `npm run start:local` | http://localhost:3000 |
| Tests                             | `npm test`            |                       |

The admin panel is at `/admin`.

Without a `.env` file the site runs on mock data, as described at the top.

## 4. Publish

Any host that runs Node works. With [Vercel](https://vercel.com) (free):

1. Push this project to your GitHub repository.
2. In Vercel choose **Add New > Project** and import that repository.
3. Under **Environment Variables** add the values from your `.env` file.
4. Press **Deploy**. Every later push to `main` publishes again.

## Check after setup

- [ ] The home page shows the 14 products.
- [ ] Place a test order; it appears under **Admin > Orders**.
- [ ] Send a custom request with a photo; the photo opens under **Custom Requests**.
- [ ] Ask a question on **Ask us**, reply under **Admin > Queries**, and see the reply.
- [ ] Add a product with a photo; it appears in the shop.
- [ ] Join the newsletter; the email appears under **Subscribers**.
