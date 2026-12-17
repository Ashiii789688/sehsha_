# How to explain the project

## In one sentence

SEHSHA is an online modest-wear boutique where customers shop or order custom-stitched
pieces, and the owner manages everything from a private admin panel.

## The parts

```
Browser          React screens                     src/shop, src/admin
   |             one fetch per action              src/shared/api
   v
Next.js server   API routes                        src/app/api
   |             rules in TypeScript               src/server
   v
Supabase         PostgreSQL, password check, photos
```

- **Front end:** React with TypeScript and Tailwind CSS.
- **Back end:** Next.js. We wrote the API and all the business rules.
- **Database:** PostgreSQL, hosted by Supabase. We write our own SQL.

The browser never talks to the database. It only calls our API.

## Follow one order through the code

This is the best thing to show a teacher.

1. The customer presses **Place Order** (`src/shop/screens/CheckoutScreen.tsx`).
2. The screen calls `api.placeOrder`, which sends `POST /api/orders`
   (`src/shared/api/index.ts`).
3. The route checks the shape of the data (`src/app/api/orders/route.ts`, `src/server/schemas.ts`).
4. `placeOrder` in `src/server/orders.ts` opens a **transaction**: it checks the limits, locks
   the products, checks the stock, calculates the price from the database, saves the order and
   reduces the stock. If any step fails, everything is undone.
5. The order number goes back to the screen.

## The wow feature: Build Your Look

The customer picks an outfit (or a top and bottom), a bag and jewellery, and sees them
together on a style board. "Surprise me" styles a random look, the address can be shared on
WhatsApp, and three different kinds of piece earn a discount that the admin sets. The server
calculates the discount again, so it cannot be faked in the browser.

## What a customer can do

Browse by category and subcategory, search and sort; save a wishlist; add to a cart; order
with cash on delivery; track the order; request a custom abaya or dress with measurements and
a photo, then check its progress and price; ask the shop a question and read the reply on the
site; join the newsletter.

## What the admin can do

See a dashboard with low-stock warnings; manage products, photos and stock per size and
colour; add categories and subcategories; write down an order taken on WhatsApp or by phone,
and change an order until it is sent; search the order history, move an order through its
steps, record payment and tracking, print an invoice and download orders for Excel; price
custom requests; answer customer questions; set the delivery charge and look discount; change
the home page words and pictures, social links, size guide and fabric list.

## Database tables

| Table                   | Holds                                                        |
| ----------------------- | ------------------------------------------------------------ |
| `categories`            | categories and subcategories                                 |
| `products`              | the catalogue and its stock                                  |
| `settings`              | delivery charge, look discount, home page words and pictures |
| `orders`, `order_items` | each order and the items in it                               |
| `custom_requests`       | made-to-measure requests                                     |
| `customer_queries`      | conversations between a customer and the shop                |
| `subscribers`           | newsletter emails                                            |
| `lookup_failures`       | wrong tries at tracking and sign-in, to stop guessing        |
| `admins`                | who may use the admin panel                                  |

## Is the database normalised?

Mostly, with a few choices made on purpose.

- Each kind of thing has its own table. The items of an order are rows in `order_items`, not a
  list inside the order.
- A product points to its category by id, so renaming a category changes it everywhere.
- `order_items` keeps its own copy of the name and price, so an old order stays correct after a
  product changes or is deleted.
- `orders` keeps its totals and the customer's details, because a receipt must not change and
  customers have no accounts.
- Colours, sizes, stock, measurements and messages are lists inside one row (arrays and JSON).
  They are always read together with that row. A stricter design would give each its own table,
  so do not call the database fully normalised.

## How the code is kept consistent

- Each API route does the same three steps: check who is asking, check the shape of the data,
  call one function in `src/server`.
- Admin routes are written with `adminRoute`, which checks the admin before anything else.
- The checkout and question forms use one set of rules (`src/shop/lib/validation.ts`) in the
  browser and again on the server.
- The type check and the lint check refuse unused code.

## Questions a teacher may ask

**Why Next.js?**
One project holds both the screens and the server, in one language (TypeScript). The shared
types mean a mistake between the two is caught before the site runs. Shop pages are built on
the server, so products are in the page as soon as it opens.

**Why did you also use Supabase? Is it not a back end?**
We use it as a hosting service for three things: the PostgreSQL database, checking passwords,
and storing photos. The API, the rules and the security checks are our own code.

**How does admin sign-in work?**
The server sends the email and password to Supabase Auth, which checks them (passwords are
stored only as hashes). The server keeps the returned tokens in **HttpOnly cookies**, which
page scripts cannot read. Every admin API route is wrapped in `adminRoute`, which checks the
token and that the user is in the `admins` table. Hiding the admin page is not the
protection; that check is.

**Can someone keep guessing the admin password?**
After 10 wrong passwords for one email from one place, the server stops trying for 15 minutes.
Someone using many places could get round this, so the password still has to be a strong one.

**What stops SQL injection?**
Values are never joined into SQL text. They are sent separately (`$1`, `$2`), so the database
treats them as data only.

**Can a customer change a price in the browser?**
No. The browser sends only which product, size, colour and quantity. The server reads the
price from the database. If the total differs from what the customer saw, the order is
stopped and the new price is shown.

**Two people buy the last piece at the same moment?**
The product row is locked (`select ... for update`) until the first order is saved. The second
then sees that nothing is left.

**What if someone presses the button twice, or the internet drops?**
The button locks at the first click. Each checkout also carries a reference, so the same
checkout sent again returns the same order number instead of making a second order.

**Can one customer read another's order or conversation?**
Opening one needs both its number and the phone it belongs to, and after 20 wrong tries in an
hour it stops answering. A phone number is still not proof of identity, so the shop writes
order details only in conversations it started itself.

**Why is Row Level Security switched on with no rules?**
Supabase also offers the tables on a public web address. With Row Level Security on and no
rules, nothing can be read or written that way. Our server connects directly and does its own
checks.

**What stops fake orders?**
One phone number can have at most three orders waiting to be confirmed, an order holds at most
20 pieces, and the shop confirms by phone before sending. This limits abuse but does not end
it: someone using many numbers would need a CAPTCHA to stop.

**How did you test it?**
Automated tests (`npm test`) run the server code and SQL against an in-memory PostgreSQL:
prices, stock, limits, order changes, and that every admin route refuses a visitor. Scripted
browser runs click through the shop and admin panel on phone, tablet and desktop sizes.

**What would you add next?**
Customer accounts, automatic WhatsApp messages, online payment, several photos per product,
profit reports and new-order alerts by email.

## Where the code is

| Folder                | Contents                                                |
| --------------------- | ------------------------------------------------------- |
| `src/app/`            | one folder per page; `api/` holds the API routes        |
| `src/server/`         | back end: rules, sign-in, database                      |
| `src/shop/`           | customer screens and components, cart and wishlist      |
| `src/admin/`          | admin screens and components                            |
| `src/shared/`         | used by both: types, form fields, price and stock maths |
| `src/test/`           | automated tests                                         |
| `supabase/schema.sql` | the whole database                                      |

## Honest notes

- The spam protection is basic: limits per phone number, and no CAPTCHA.
- A reply appears on the site; the customer is not notified automatically. The admin panel has
  a WhatsApp link to tell them.
- Anyone can upload a reference photo (images only, 3 MB limit), as custom orders need it.
  The number of uploads is not limited, and unused photos are not cleaned up.
- The design started from a generated interface; the database, ordering, custom requests,
  admin panel and back end were added on top. Say so if asked, and be ready to show the code.
