# Savoria Restaurant Website

Savoria is a responsive Ethiopian and Mediterranean restaurant website with a premium visual identity.

## Features

- Restaurant homepage with hero content, menu categories, featured dishes, reviews, and story
- Searchable and filterable food menu
- Dish details with portions and extras
- Persistent shopping cart
- Checkout form with delivery details and payment selection
- Order tracking page
- Customer account interface
- Separate administrator, kitchen, and delivery interfaces
- Staff sign-in and Supabase role checks on protected interfaces
- Database-enforced row and column access policies plus server-side status transitions
- Realtime order updates for kitchen and customer tracking
- Delivery, pickup, and dine-in checkout choices
- Mobile and desktop layouts
- Custom browser-tab favicon

## Run

Open `index.html` in a browser.

Alternatively, start a local server:

```text
python -m http.server 4173
```

Then visit `http://127.0.0.1:4173`.

## Files

- `index.html` - Website structure
- `styles.css` - Visual design and responsive styles
- `app.js` - Menu, cart, checkout, and navigation behavior
- `favicon.svg` - Browser-tab logo
- `chef.html` - Separate kitchen order queue
- `delivery.html` - Separate delivery-person interface
- `admin.html` - Separate administrator overview
- `role.js` - Staff authentication, API access, and order notifications
- `roles.css` - Styles for separate role pages

## Enable the free Supabase API

Supabase is the backend provider selected for this project. It provides a free PostgreSQL database, authentication, REST API, Realtime updates, storage, and Row Level Security.

1. Create a free project at https://supabase.com
2. In Supabase SQL Editor, run `supabase-schema.sql`
3. In `supabase-config.js`, enter the project URL and publishable/anon key
4. Create staff accounts through Supabase Authentication
5. In the Supabase SQL Editor, assign staff roles using their Auth user UUID; customers cannot edit this role:
   `update public.profiles set role = 'chef' where id = 'STAFF_USER_UUID';`
   Use `delivery` or `admin` for the other staff roles.
6. Enable Anonymous Sign-ins in Supabase Auth if guest checkout should work
7. Open the website through a local web server or HTTPS hosting

The customer navigation does not link to staff pages. Staff pages require a signed-in account whose database profile role matches that page. RLS and database RPCs also enforce permissions; hiding pages is not the security boundary.

Never place the Supabase service-role key or any secret key in `supabase-config.js` or any browser file.

## Current Scope

The Supabase integration is inactive until a project URL/key are supplied and the schema is applied. Without that setup, customer ordering is disabled and staff pages remain locked. Payment processing, production deployment, and full operational testing still require external provider credentials and configuration.
