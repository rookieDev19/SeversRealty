# Sever's Realty Development Management System: Design

Date: 2026-12-04. Sources: `ABSTRACT_Severs_Realty_v2.docx` (what the system does) and the six role decks dated October 21–24, 2026 (how it looks and flows). Where this document says **[call]**, the user did not decide it. It is the builder's proposal, and the user can change it.

## 1. Intent

A working web version of the six PowerPoint prototypes. It manages housing applications, home units, homeowners, payments, land titles, news, and complaints/service requests for Sever's Realty in Pagadian City.

**[call]** The main use is the capstone defense. It runs on a laptop and is shown live, with sample data. It should still be built honestly: real logins, real database, and role checks on the server, so that a panel member can't break it by typing a URL.

**Success:** each role logs in and can do everything the abstract lists for it, on screens that look like the decks. The whole demo works without internet. Real email is optional.

**Non-goals:** online payment (GCash, card), SMS, mobile app, multi-branch, real hosting/deployment, interest calculations beyond the flat schedule shown in the decks.

**Anti-goals:** a screen that looks right but does nothing. A role that can reach another role's data through the API. Money totals that don't add up between the Payments list, the receipt and the homeowner's balance.

## 2. Approach

The user picked MERN. That leaves one sensible layout:

- `client/`: React (Vite) + React Router + Tailwind CSS. A single-page app.
- `server/`: Node + Express + Mongoose. A JSON API under `/api`. It also serves uploaded files.
- **Database:** MongoDB. Local `mongodb://127.0.0.1/severs` by default; an Atlas URL works through `.env`.

Alternatives I dropped:
- **Next.js:** it isn't the MERN stack the user named.
- **A separate admin template or UI kit:** the decks already define the look, and a kit would fight it.

**Smaller option (not chosen):** one shared "data table + form" screen driven by config for all roles. It is less code, but the decks differ per role (columns, buttons), so plain per-screen components are clearer to defend and to change.

**Libraries [call]:**
- **Auth:** `jsonwebtoken`, `bcryptjs`
- **Uploads:** `multer`
- **Email:** `nodemailer`
- **Seeding:** `dotenv`

Printing uses the browser's `window.print()` with a print stylesheet, with no PDF library. Dialogs use the browser's `<dialog>` element. Dates use the built-in `Intl.DateTimeFormat`, with no date library.

## 3. Look (from the decks)

- **Header:** dark red (`#7F0000`) full-width bar with the gear logo on the left. It reads "SEVER'S REALTY" and, once logged in, "DEVELOPMENT MANAGEMENT SYSTEM" in white bold.
- **Logged-in menu:** a grey bar (`#ADA9A9`) below the header, with module links. The active link sits on a darker grey pill.
- **Top right when logged in:** "Welcome, <first name>!" and a red LOGOUT button (logout asks "Are you sure you want to logout?").
- **Public pages:** a white strip with CONTACT US · ABOUT US links and a blue LOGIN button. Content sits in a navy panel (`#323F4F`) with a darker title tab (`#222A35`). Unit cards have a photo, a grey name bar and a blue "starts at Php…" bar.
- **Lists:** an orange title box (`#F08A5D`) with white caps text, then "Search By: [dropdown] [input] SEARCH" with a blue (`#2E75B6`) button.
- **Tables:** red-orange header (`#E8401C`), white caps text, light lavender striped rows. Empty results show "NO RECORDS FOUND!".
- **Home page after login:** "WELCOME BACK <ROLE> <NAME>", with the name in dark red.
- **Confirms:** every save, submit, pay, deactivate or delete opens a small "Are you sure…? YES / CANCEL" dialog, exactly as in the decks.
- **Images:** the logo and unit photos are extracted from the decks into `client/public/img/`.
- **Font:** a bold sans-serif (the decks use Open Sans). It is loaded locally, not from a CDN, so offline demos work.

## 4. Roles and navigation

| Role | Menu (in deck order) |
|---|---|
| IT Admin | Applications · Home Owners · Payments · Home/Units · News/Announcements · Requests · Contact Us · About Us · Settings |
| Admin Manager | Applications · Home Owners · Payments · Home/Units · News/Announcements · Requests · Contact Us · About Us · My Account |
| Liaison Officer | Applications · Homeowners · Land Title · Home/Units · News & Announcement · Requests · Contact Us · About Us · My Account |
| Accounting Officer | Applications · Home Owners · Payments · Home/Units · News/Announcements · Requests · Contact Us · About Us · My Account |
| Client | My Applications · My Home · My Payment · Home/Units · Requests · Contact Us · About Us · My Account |
| Unregistered | Available Home Units (landing) · Application Guide · Contact Us · About Us · Login |

The role is named **Accounting Officer** everywhere (user decision), even where the abstract says "Accounting Clerk".

## 5. Screens and what each role can do

`V` = view, `E` = edit/act. Everything not listed is hidden in the menu **and** refused by the API (403).

### Public (no login)
- **Available Home Units:** a card grid. Search By: All / Phase (1–3) / Unit Name / Unit Type (Single-Detached, Rowhouse, Duplex, Triplex) / Date Built (From–To). VIEW opens Unit Details.
- **Unit Details:** Unit ID, name, total area, bedrooms, bathrooms, storeys, unit type, location, phase, price, reservation fee, periodic payments, years to pay, monthly amortization, photos. CONTACT NOW! goes to Contact Us. BACK.
- **Application Guide:** the 6 steps and 6 requirements text from the deck.
- **Contact Us:** cellphone numbers (Globe / TnT / TM), social media links, email.
- **About Us:** company text.
- **Login:** email + password; "Incorrect email or password." on failure.
- **Forgot password:** enter email, and a temporary password is emailed. The user must change it at next login. "Email not found." if no match.

### Applications
- **List (IT Admin, Admin Manager, Accounting Officer, Liaison Officer):**
  - Columns: Application ID No., Application Date, Applicant, Unit Name, Unit Type, Unit Amount, Status, Date Approved/Cancelled.
  - Search by: ID, application date (From–To), applicant, unit name, unit type, status, date of payment.
  - Status values: **Pending → For Payment → Approved**, or **Cancelled**.
- **View application form** (all four roles):
  - personal info: name, sex, birthdate, age, citizenship, marital status, email, phone 1/2, current and permanent address
  - employment: status, occupation, employer, monthly income
  - uploaded requirements (Admin Manager and IT Admin can open the files)
  - applied unit (VIEW APPLIED UNIT)
- **Add application (Liaison Officer only).** A step-by-step page:
  1. NEW USER or EXISTING USER (an existing client is found by email).
  2. Enter the email. A 6-digit OTP is sent ("A 6-digit OTP has been sent…"), with VERIFY / CHANGE EMAIL / Resend code. A wrong code shows "Incorrect code!".
  3. The application form (fields above) and a photo (upload, or Take Photo using the webcam via the browser's `getUserMedia`).
  4. Upload the requirements: Gov. ID, Birth Cert., Marriage Cert. (only if married), Cert. of Employment, 3 Months Payslips, Proof of Billing. Images or PDF, 5 MB max each.
  5. Choose the home unit: phase → model (shows Total / Available / Sold) → house map grid (House Z-01 … with AVAILABLE/SOLD). Pick an available house.
  6. Pick the reservation payment method (Cash). TERMS AND CONDITIONS (the deck's 9 lines), then ACCEPT.
  7. Submit, then "RESERVATION & ACCOUNT CREATED SUCCESSFULLY!". A client account is created with a temporary password and emailed. The house is held (status **Reserved**) so no one else can pick it. The application becomes **For Payment**.
- **Print list (Liaison Officer):** a print view of the current filtered list.
- **Receive reservation fee (Accounting Officer):**
  - PAY on a For Payment application shows Amount Due and Amount Received.
  - Amount Received below the Amount Due shows "INSUFFICIENT AMOUNT!".
  - Confirm, then an **Official Receipt**: Receipt No. (sequential, 6 digits), Applicant, Application ID, Payment For: Reservation Fee, Amount Paid, Date, Received By. It can be printed.
  - The application becomes **Approved**. A **Homeowner** record and its amortization schedule are created. The house becomes **Sold**.
- **Cancel application (Admin Manager, IT Admin) [call]:** with a confirm. The house goes back to Available.
- **Assumption of unit (Liaison Officer):**
  - Enter the first owner's ID, select the owner and unit, then the assuming buyer (NEW/EXISTING user with OTP, as above). The page shows the transfer fee, total amount, payment method and the terms.
  - Then the printable **Assumption of Housing Agreement** (deck text).
  - Submit. The new owner takes over the remaining schedule. The old owner's account state becomes **Inactive**. The record shows Type of Ownership **Assumed** and "Assume/Active".
  - The transfer fee is recorded as a payment with remark "Assumption Confirmed", and the Accounting Officer issues its receipt **[call]**.

### Home Owners (IT Admin, Admin Manager, Accounting Officer, Liaison Officer)
- **List:**
  - Columns: Owner's ID, Owner's Name, Unit Name, Unit Type, Price, Purchase Date, Years to Pay, Payment Frequency, Type of Ownership, Account State.
  - Search by: owner ID, name, unit name, unit type, payment frequency, account state.
- **Owner page, as tabs:** OWNER'S INFO, houses availed (Property ID, location, lot area, monthly amortization, remaining balance, status), AMORTIZATION SCHEDULE (date, amount, balance, PAID/DUE), TRANSACTION HISTORY (Transaction ID, date, type, amount, reference no., remarks), LAND TITLE status, and VIEW ASSUME DETAILS if assumed.

### Payments
- **List of Payment Dues (IT Admin, Admin Manager, Accounting Officer):**
  - Columns: owner, unit, amount due, penalty, total amount due, due date. It shows unpaid installments up to the selected month.
  - The list can be printed with "Prepared by" and a timestamp.
- **Record monthly payment (Accounting Officer only):**
  - On a due item, PAY shows Month of, Year, Amount Due, Penalty, Total Due and Payment Received.
  - Then confirm, then an Official Receipt.
  - Paying ahead for several months is allowed ("Months to pay") **[call]**.
- **Payment Records (IT Admin, Admin Manager, Accounting Officer):**
  - Columns: Transaction ID No., owner, unit, amount, penalty, date.
  - A From–To date filter and a TOTAL. The Accounting Officer can print it.
  - Clicking a row shows the payment history for that owner (OR number, payment type, date, amount).

### Land Title (Liaison Officer)
- **List of homeowners for land title:** Owner ID, name, unit, date of full payment, requirements (COMPLETE/INCOMPLETE), state (NOT RELEASED/RELEASED), date released.
- **RELEASE:** only when the balance is 0. Confirm, then "LAND TITLE RELEASED!".

### Home/Units
- **All staff:**
  - Phase → model cards with Total / Available / Sold counts → house map with AVAILABLE/SOLD/RESERVED tiles.
  - Unit details as on the public page.
- **IT Admin and Admin Manager:**
  - ADD UNIT / edit a model: Home ID, model name, unit type, phase, location, lot area, floor area, bedrooms, bathrooms, storeys, price, reservation fee, payment frequency, years to pay, date built, photos (up to 12), map image.
  - Add houses (codes such as Z-01) under a model.
  - A house can't be deleted once it is reserved or sold.
- **Client:**
  - Search by unit name, unit type and phase, and view details.
  - **AVAIL NOW!** creates a **Pending** application for that house, using their saved info and requirements upload. The Liaison Officer then moves it to For Payment **[call]**.

### News/Announcements
- **Everyone logged in** can view it as a list of posts (date | tags, heading, content, image).
- **IT Admin** can CREATE / edit / DELETE posts, each with a confirm. The abstract says the IT Admin only *views* news, but the IT deck shows create/update/delete. The deck wins **[call]**.

### Requests (complaints and service requests)
- **Client:**
  - ADD: full name and email (prefilled), date, type, and details.
  - Types: Water Supply/Water Leakage, Garbage Collection, Electricity/Street Lights, Roads/Pavement/Potholes, Drainage/Flooding, Sewage/Septic System, Plumbing Problems, Security/Safety, Noise/Disturbance, Roof/Ceiling Problems, Street Cleanliness, For Inspection/Repair.
  - The client sees their own list with status.
- **Staff list:** name, email, complaint/request, date submitted, status, date resolved. Search by status/type/date.
- **Admin Manager:** RECEIVE (Under Review → In Progress), RESOLVE (→ Resolved, which sets the date resolved), CANCEL.
- **IT Admin:** same actions as the Admin Manager (the abstract says "view and manage").
- **Liaison Officer and Accounting Officer:** view only.

### Contact Us / About Us
- **Viewing:** all roles.
- **Editing:** IT Admin and Accounting Officer. The abstract says the Accounting Officer can edit these. It looks odd, but it was kept as written **[call]**.

### My Account (every logged-in role)
- View, and EDIT personal info: names, birthdate (age is computed), sex, marital status, email, phones, addresses.
- Change password: old / new / confirm, with a minimum of 8 characters **[call]**.

### Settings (IT Admin)
- **My Account**, as above.
- **System Settings / Users Account:**
  - LIST OF ALL USERS: User ID, full name, user type, date created, status, date of deactivation, reason.
  - ADD EMPLOYEE: personal info plus role (Admin Manager, Liaison Officer, Accounting Officer, IT Admin). A temporary password is emailed or shown.
  - EDIT USER'S INFORMATION.
  - DEACTIVATE: the reason is required. A deactivated user cannot log in, and an existing session stops at the next request.
  - REACTIVATE.
  - The IT Admin can't deactivate themself.

### Client-only
- **My Applications:** their applications (ID, date, unit, amount, status), plus VIEW APPLICATION FORM and VIEW APPLIED UNIT.
- **My Home:**
  - LIST OF MY HOME (unit, unit price, move-in date, occupancy status).
  - Each home's details: house unit type, move-in date, house size, lot size, parking.
  - MORTGAGE INFO: total price, payment frequency, term, monthly payment, due date ("Every 9th of the month"), late penalty, total paid, remaining balance, approval date, start date.
  - Payment schedule.
  - Utilities & Services, and Community Rules: free text per phase, set in seed data **[call]**.
- **My Payment:** their own payment records, searchable by date, with each receipt viewable.

## 6. Money rules

The decks show a flat schedule with no interest. For example: balance ₱1,560,000, then ₱10,000 a month, then ₱1,550,000, ₱1,540,000, and so on.

- **Amount financed** = unit price − reservation fee.
- **Installment count** = years to pay × periods per year (Monthly 12, Quarterly 4, Annually 1).
- **Installment amount** = amount financed ÷ installment count. Amounts are stored as **whole centavos (integers)** to avoid rounding drift. Any leftover centavos go on the **last** installment, so the schedule always sums exactly to the amount financed.
- **Due date:** the first due date is one period after the approval date, on the same day of the month, clamped to the month's last day (so the 31st becomes the 30th or 28th).
- **Penalty [call]:** 3% of the installment amount for each installment paid after its due date. The deck shows ₱10,000 → ₱300 and the "3%" label. The penalty is computed when the payment is recorded, from that day's date. It is not stored ahead of time.
- **A payment** covers the oldest unpaid installments first. Partial payment of an installment is **not** allowed **[call]**. Received below Total Due shows "INSUFFICIENT AMOUNT!". Any amount above it is recorded as change given, not credit.
- **Remaining balance** = amount financed − sum of paid installment amounts (penalties don't reduce the balance).
- **Fully paid:** when the balance is 0, the owner's land title row shows a date of full payment.
- **Receipt numbers** come from one MongoDB counter, incremented atomically (`findOneAndUpdate` with `$inc`), so two clerks paying at once never get the same number.
- **Applying the payment** uses ordered writes, not a transaction (a local MongoDB has none):
  1. Mark the installments paid with an update that only matches if they are still `status: 'due'`. If nothing matched, stop: someone already paid them, so a double-click can't pay twice.
  2. Take the receipt number.
  3. Create the payment record.

  `shortcut: a crash between steps 1 and 3 leaves installments paid with no record, so move to a transaction if it ever runs on a replica set or Atlas.`

## 7. Data (MongoDB collections)

- **users:**
  - userId (USR-00001), role, names, sex, birthdate, citizenship, maritalStatus, email (unique, lowercase), phones, addresses
  - employment info (clients), photo
  - passwordHash, mustChangePassword, status (active/inactive), deactivatedAt, deactivationReason, createdAt
- **phases:** name, location, map image, utilities text, community rules text.
- **models (home units):** homeId, name, unitType, phase, location, lot/floor area, bedrooms, bathrooms, storeys, price, reservationFee, paymentFrequency, yearsToPay, dateBuilt, photos[].
- **houses:** code (Z-01), model, status (available/reserved/sold).
- **applications:** appId (APP-0001), client, house, form snapshot (the personal and employment info at the time of application), requirements[] (type, file path), status, dates (applied, approved, cancelled), createdBy (liaison), paymentMethod.
- **homeowners:** ownerId (OWN-0001), client, house, application, price, reservationFee, purchaseDate, frequency, yearsToPay, ownershipType (original/assumed), accountState (active/inactive), schedule[] (no, dueDate, amount, status, paidAt, paymentId), landTitle {requirementsComplete, state, releasedAt}, assumedFrom.
- **payments:** trxId, receiptNo, homeowner or application, type (reservation/monthly/transfer), installments covered, amount, penalty, received, change, method, referenceNo, receivedBy, date.
- **requests:** client, type, details, status, dates (submitted, received, resolved, cancelled), handledBy.
- **news:** heading, tags, content, image, date, author.
- **settings:** a single document for Contact Us and About Us text.
- **otps:** email, codeHash, expiresAt (10 min, with a TTL index), attempts (max 5).
- **counters:** for the IDs and the receipt number.

## 8. Security (kept even for a demo)

- **Passwords:** bcrypt-hashed. Temporary passwords come from `crypto.randomBytes`, and so do OTPs (`crypto.randomInt`).
- **Login token:** a JWT in an `httpOnly` cookie, signed with `JWT_SECRET` from `.env`, expiring after 8 hours.
- **Checks on every API route:**
  - the user is logged in
  - the account is still active (read from the database on each request, so deactivation takes effect at once)
  - the role is allowed
- **Clients** only ever get their own records. The server filters by the logged-in user id, never by an id sent from the browser.
- **Uploads:** checked by MIME type and extension (jpg, png, pdf), size-limited, and stored under random names in `server/uploads/`. Requirement files are served only to logged-in staff and to the owning client. Unit photos are public.
- **Input:** Mongoose schemas validate types. Search text is escaped before it is used in a regex.
- **Login and OTP rate limits:** an in-memory counter, 10 tries per 15 minutes per IP and email. `shortcut: per-process memory, move to the database if ever run on more than one server.`

## 9. Email

- **SMTP settings:** set in `.env` (for example Gmail with an app password). Nodemailer sends the OTP, the new-account details and the forgot-password temporary password.
- **No SMTP set (demo mode):** the server logs the email to the console, and the page shows the code or password in a yellow "Demo mode" box. The demo then works offline.

## 10. Seed data and running it

- `npm run seed` loads:
  - one user per role (the README lists the email and password)
  - phases 1–3
  - every model and house named in the decks (Zaara, Zuri, Zyrell, Sheena, Ziva, Zaria, Amara, Zoya, Zeina, Mora, Nova, Sora, Tanza, Aimee, Paniqui, Angeli, Zaragoza…)
  - the deck's sample applicants, homeowners, payments, requests and news
  - the deck's Contact Us and About Us text
- `npm run dev` runs the client (Vite, which forwards `/api` to the server) and the server together. There is no separate production build mode, because the site only runs on a laptop.
- **README:** install steps for Node 20+ and MongoDB, the `.env` example and the demo logins.

## 11. Testing

The server uses the `node:test` runner plus `mongodb-memory-server`, so tests need no running database. They cover:
- schedule generation (sums, the last-installment remainder, month-end clamping)
- the penalty rule
- payment application: oldest first, insufficient amount, and no double-paying a due item
- role access: each role gets 403 on another role's routes, and a client can't read another client's home
- the OTP: expiry, attempts, wrong code
- deactivation blocking login

The UI has no automated tests. Instead, a manual walkthrough per role follows the decks.

## 12. Left to the builder

- Exact component split, file names and API route names.
- Pixel details beyond the colors and layout above. When in doubt, match the slide.
- The wording of new messages not in the decks.
- Which deck photos map to which model, when a slide shows a photo without a clear name.
