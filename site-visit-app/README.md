# DD Site Visits (iPhone and Android)

The Daylight Doctor site visit app, built with Expo. It records a survey, prices it from the VELUX list prices, and makes the customer quotation and the installer job pack as PDFs to share.

## What it does

- **Jobs list**: search, filter by status (Surveyed, Quoted, Accepted, Booked, Done), and see each job's total.
- **Details**: customer, visit date, roof covering, pitch, storeys, access, scaffold, parking and hazards, plus general photos.
- **Windows**: a drawing of each window at its size. Dropdowns for the existing make and VELUX type. The type on the ID plate fills in the replacement size, the GGL-5 trim and the flashing. Also a product, size and glazing picker with list prices, flashing, ELX adaptor, blinds, photos and notes.
- **Price**: every quote line at list price ex VAT, with tap-to-change prices. Extras (scaffold, making good, disposal) and totals.
- **Send**: the quote PDF (customer sees only Subtotal ex VAT, VAT and Total inc VAT) and the job pack PDF (materials to load, site and access, window details and photos, no prices). Both open the phone's share sheet for email, WhatsApp or Files.

Prices are VELUX list prices (ex VAT): the July 2026 file for quotes dated before 1 January 2027, and the February 2027 file from then on. Installation, trim and VAT rates are in Settings. Everything is saved on the phone only.

## Run it

```bash
cd site-visit-app
npm install
npx expo start
```

Scan the QR code with the Expo Go app (iPhone or Android) to try it.

## Install it properly on phones

Use EAS Build (needs a free Expo account; an Apple Developer account for iPhone):

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview   # installable APK
eas build --platform ios                          # then TestFlight
```

## Updating prices

`src/data/prices-2026.json` and `src/data/prices-2027.json` hold the public list prices only. Regenerate them from a new VELUX Product Master File and update `bookFor()` in `src/lib/catalog.ts` with the new start date.

## Checks

```bash
npx tsc --noEmit
npx expo lint
```

## Sync (Supabase)

Jobs sync between Ian's phone and PC, and job packs go to the installers, through the
Supabase project `dd-site-visits`. Everyone signs in with an email and password.

- **Admin (Ian)**: every job, with prices. Changes are saved on the device first and sent
  when there is signal.
- **Installers (Steve, Karl)**: only the job packs Ian shares with them on the Send tab,
  and only once the job is **Booked**. Packs never include prices. Their notes, photos and
  "Job complete" come back to Ian's job (Send tab, "From the installers"), and "Job complete"
  sets the job to Complete.

One-off setup in the Supabase dashboard:

1. SQL Editor > New query: paste `supabase/schema.sql` and click Run.
2. Authentication > Users > Add user > Create new user, with "Auto Confirm User" ticked, for each person.
3. SQL Editor: paste `supabase/users.sql`, put in the real emails, and click Run.
4. Authentication > Sign In / Providers: turn off "Allow new users to sign up".

The app holds only the publishable key (`src/lib/supabase.ts`), which is meant to be public.
Who sees what is enforced by the database rules in `schema.sql`. Never put the secret key
or database password in the app or this repository.
