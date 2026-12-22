# LIFE DROP — Blood Donor Finder

**Every Drop Saves a Life**

LIFE DROP is a responsive college project that demonstrates how people can search for verified, publicly opted-in blood donor records by blood group and city. It is designed to promote awareness of voluntary blood donation and responsible handling of donor information.

> **Safety notice:** This project is an educational demonstration, not an emergency service or an official blood bank. Search results do not confirm a donor's current availability, medical eligibility, or blood compatibility. For an urgent blood requirement, contact an authorized blood bank or hospital directly. Do not delay medical care while using this project.

## Project features

- Donor registration with name, blood group, city, and 10-digit mobile number.
- Required registration consent and separate optional consent for public search listing.
- Public search filters for blood group and city.
- Public results show only blood group and city; donor name and mobile number are not displayed.
- Only records marked verified, not rejected, and opted in to public search can appear in public results.
- Admin sign-in through Supabase Auth and an admin authorization check.
- Admin dashboard with total, pending, verified, and rejected counts.
- Admin actions to verify, reject, move a verified record back to pending, and restore a rejected record to pending.
- Responsive layout for mobile and desktop screens.

## Technology

- HTML5
- CSS3
- JavaScript
- Supabase (database, Row Level Security, and administrator authentication)
- Supabase JavaScript client loaded from jsDelivr

## Project structure

```
life-drop-blood-donor-finder/
├── index.html
└── README.md
```

## Run the project

1. Open the repository and use the hosted page if a deployment has been configured, or download/clone the repository.
2. Open `index.html` in a modern browser.
3. An internet connection is required for the Supabase client and database operations.
4. Configure the Supabase project URL and public client key in the JavaScript section of `index.html` for your own deployment.
5. Configure the `donors` table, Row Level Security policies, and the `is_life_drop_admin()` authorization function in Supabase before using the admin dashboard.

The browser key used by a Supabase client is a public client key, not an administrator secret. Keep database access protected with correctly configured Row Level Security. Never place a Supabase service-role key or other secret in frontend code.

## Donor data and privacy

The donor table used by this project contains these fields:

- `id`
- `full_name`
- `blood_group`
- `city`
- `mobile`
- `consent`
- `public_search_consent`
- `is_verified`
- `is_rejected`
- `rejection_reason`
- `created_at`

Public search is intended to read only `blood_group` and `city`, and only for verified, non-rejected records with separate public-search consent. Full donor details are intended for authorized administrators only. These protections depend on correct Supabase Row Level Security policies and must be reviewed before any real-world deployment.

## Important limitations

- No SMS or mobile OTP verification is implemented.
- Donor availability is not updated or confirmed in real time.
- The project does not assess donor health or medical eligibility.
- The project does not determine blood compatibility or replace medical advice.
- No emergency blood-request, hospital integration, or official blood-bank integration is implemented.
- A record being verified by a project administrator is not medical clearance to donate.

## Suggested test checklist

- Submit a donor registration with valid details and required consent.
- Confirm that a registration without required consent is blocked.
- Confirm that public-search consent is optional.
- Search using a blood group and/or city.
- Confirm that pending, rejected, and non-opted-in records are not shown publicly.
- Confirm that public results never show donor names or mobile numbers.
- Sign in as an authorized administrator and test the dashboard status actions.
- Confirm that an unauthorized account cannot access administrator data or update donor records.

## Academic project note

This repository is intended for learning and demonstration. Before considering real-world use, add and independently test stronger identity and consent verification, donor availability and withdrawal controls, abuse prevention, privacy and data-retention procedures, secure operational administration, and appropriate coordination with authorized healthcare or blood-bank services.
