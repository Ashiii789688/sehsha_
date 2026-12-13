# How to explain the project

## In one sentence

SEHSHA is an online modest-wear boutique where customers shop or order custom-stitched
pieces, and the owner manages everything from a private admin panel.

## The parts

```
Customer                         Admin
   |                               |
   v                               v
Website: React + TanStack Start (TypeScript, Tailwind CSS)
   |
   v
Supabase: PostgreSQL database, login, photo storage
```

## Mock data now, Supabase later

The screens talk to one interface, `Backend` (`src/shared/backend/types.ts`). It has two
implementations: `mock.ts` keeps sample data in the browser, `supabase.ts` uses the real
database. Adding the Supabase keys switches between them; no screen changes. The security
answers below apply to the Supabase version. Mock data is for demonstration only.

## The wow feature: Build Your Look

The customer picks an outfit (or a top and bottom), a bag and jewellery, and sees them
together on a style board. "Surprise me" styles a random look, the address can be shared on
WhatsApp, and three different kinds of piece earn a discount that the admin sets. The
database checks the discount again, so it cannot be faked in the browser.

## What a customer can do

Browse by category and subcategory, search and sort; save a wishlist; add to a cart; order
with cash on delivery; track the order; request a custom abaya or dress with measurements
and a photo, then check its progress and price; ask the shop a question and read the reply on the site; join the newsletter.

## What the admin can do

See a dashboard with low-stock warnings; manage products, photos and stock per size and
colour; add categories and subcategories; write down an order taken on WhatsApp or by phone,
and change an order until it is sent; search the order history, open an order, move it
through its steps, record payment and tracking, print an invoice and download orders for
Excel; price custom requests and correct their details; answer customer questions or message a
customer first about an order; set the delivery charge and look discount; change the home page words and pictures, style
guide looks, social links, size guide and fabric list.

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
| `admins`                | who may use the admin panel                                  |

## Questions a teacher may ask

**How is the data protected?**
The database has Row Level Security. Visitors can only read products. Only a signed-in
admin can read orders, measurements and emails. Hiding the admin page is not the
protection; the database rules are.

**Can one customer read another's conversation?**
Visitors cannot read the table at all. A conversation opens only through a database function
that needs both its number and the phone it belongs to. The numbers are random, and after too
many wrong tries the function stops answering for a while. A phone number is still not proof
of identity: someone who knows it can _start_ a question in that name, so the shop writes
order details only in conversations it started itself.

**Can a customer change a price in the browser?**
No. The browser sends only which product, size, colour and quantity. The database function
`place_order` looks up the price itself and calculates the total. If that total differs from
what the customer saw, the order is stopped and the new price is shown.

**What if someone presses the button twice, or the internet drops?**
The button locks at the first click. Each checkout also carries a reference, so the same
checkout sent again returns the same order number instead of making a second order.

**What stops fake orders?**
One phone number can have at most three orders waiting to be confirmed, an order can hold at
most 20 pieces, and the shop confirms by phone before sending. This limits abuse but does not
end it: someone using many phone numbers would need a CAPTCHA to stop.

**Why is it fast?**
The first page is rendered on the server, images below the top load only when needed,
each page's code is downloaded only when visited, and uploaded photos are shrunk in the
browser before they are sent.

**Why Supabase instead of our own server?**
It gives a real PostgreSQL database, secure login and file storage without running a
server ourselves. The rules and order logic are our own SQL.

**How did you test it?**
Three ways: unit tests for the prices, cart, phone and stock rules (`npm test`); tests that try
to break the database rules (`npm run test:db`); and scripted browser runs on phone and desktop
sizes, including double clicks, two tabs, wrong input and a 320px screen. The browser runs used
the mock data, so the site still needs a full run once it is connected to Supabase.

**What would you add next?**
Customer accounts, automatic WhatsApp messages, online payment, several photos per product, profit reports, new-order
alerts by email.

## Where the code is

| Folder                | Contents                                                              |
| --------------------- | --------------------------------------------------------------------- |
| `src/routes/`         | one file per page (`admin/` holds the admin pages)                    |
| `src/admin/`          | admin panel components and data functions                             |
| `src/shop/`           | customer-side components, cart and wishlist                           |
| `src/shared/`         | used by both: form fields, the data layer (`backend/`), product types |
| `supabase/schema.sql` | the whole database                                                    |

## Honest notes

- The spam protection is basic: limits per phone number, and no CAPTCHA.
- A reply appears on the site; the customer is not notified automatically. The admin panel
  has a WhatsApp link to tell them.
- Anyone can upload a reference photo (images only, 3 MB limit), as custom orders need it.
  The number of uploads is not limited, and photos left without a request are not cleaned up.
- The design started from a generated interface; the database, ordering, custom
  requests and admin panel were added on top. Say so if asked, and be ready to show the code.
