# Sever's Realty Development Management System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A MERN website that does everything `ABSTRACT_Severs_Realty_v2.docx` lists for the six roles, and looks like the six role decks.

**Architecture:**
- `server/` is an Express JSON API under `/api` on port 4000, using Mongoose models in one file.
- Money rules live in pure functions in `money.js`, which are unit-tested.
- Every route is guarded by `requireRole(...roles)`.
- `client/` is a Vite React SPA on port 5173. It proxies `/api` and `/uploads` to the server and holds one page component per screen.

**Tech Stack:**
- Node 20 LTS, Express 4, Mongoose 8, jsonwebtoken, bcryptjs, multer, nodemailer, cookie-parser, dotenv
- tests: node:test + supertest + mongodb-memory-server
- React 18, React Router 6, Vite 5, Tailwind CSS 4 (`@tailwindcss/vite`)

**Spec:** `docs/design.md`

## Global Constraints

- Role keys, used everywhere: `it_admin`, `admin_manager`, `liaison`, `accounting`, `client`. The display names are "IT Admin", "Admin Manager", "Liaison Officer", "Accounting Officer" and "Client". Never use "Accounting Clerk".
- Money is stored as integer centavos. The UI shows `₱1,560,000.00` using `Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP'})`.
- IDs:
  - users `USR-00001`
  - applications `APP-0001`
  - owners `OWN-0001`
  - payments `TRX-0001`
  - receipts `000001`
  - All come from the `counters` collection via `findOneAndUpdate({_id}, {$inc:{seq:1}}, {upsert:true, new:true})`.
- Colors:
  - header `#7F0000`
  - menu bar `#ADA9A9`
  - public panel `#323F4F`, its title tab `#222A35`
  - list title `#F08A5D`
  - table header `#E8401C`
  - button blue `#2E75B6`
  - logout red `#FF0000`
- Confirm dialogs use the decks' exact wording ("Are you sure you want to …?" with YES / CANCEL).
- Empty search results show `NO RECORDS FOUND!`.
- No new dependencies beyond the Tech Stack line. Dialogs use `<dialog>`, printing uses `window.print()`, and dates use `Intl.DateTimeFormat`.
- Uploads: jpg/png/pdf only, 5 MB max, random file names, stored in `server/uploads/`.
- Late penalty: 3% of the installment amount, per installment paid after its due date.
- OTP: 6 digits, expires after 10 minutes, at most 5 attempts.
- JWT in an httpOnly cookie named `token`, lasting 8 hours.
- Passwords: at least 8 characters.

## Review Focus

1. Two liaisons pick the same available house at the same moment. Only one reservation succeeds; the other gets 409 "House is no longer available". *(Task 4 test)*
2. A client edits the URL or API id to open another client's home or application. They get 404 and none of that data leaks. *(Task 6 test)*
3. The IT Admin deactivates a user who is still logged in. Their next API call returns 401, and the client app sends them to Login. *(Task 2 test)*
4. An application is approved on Jan 31. The first monthly due date is Feb 28 (Feb 29 in a leap year), not Mar 3. *(Task 1 test)*
5. An upload is a `.exe` renamed to `.png`, or a 6 MB file. It is rejected with 400, and nothing is saved. *(Task 3 test, which checks the MIME type, not just the extension)*

---

## File Map

```
server/
  package.json            scripts: dev (node --watch src/index.js), seed, test (node --test)
  .env.example            MONGO_URL, JWT_SECRET, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM
  src/index.js            connect mongoose, app.listen(4000)
  src/app.js              express app; mounts all routers; error handler; exports app
  src/models.js           every Mongoose schema + nextId(name, pad)
  src/money.js            buildSchedule, penaltyFor, dueItems, peso helpers (pure)
  src/auth.js             router /api/auth + requireRole middleware + rate limiter
  src/mail.js             sendMail(to, subject, text) → {demo: string|null}
  src/upload.js           multer instances: requirements, images
  src/routes/units.js     phases, models, houses (public reads + staff writes)
  src/routes/content.js   settings (contact/about) + news
  src/routes/applications.js  OTP, create, list, view, cancel, avail, reserve-pay, assume
  src/routes/owners.js    homeowners list/view, land title
  src/routes/payments.js  dues, pay, records, receipt
  src/routes/requests.js  complaints/service requests
  src/routes/users.js     my account, users admin
  src/seed.js             wipe + load demo data
  test/helpers.js         start memory mongo, login(role) → supertest agent
  test/*.test.js
client/
  package.json, vite.config.js (proxy /api and /uploads → :4000), index.html
  src/main.jsx, src/index.css (@import "tailwindcss"; @font-face Open Sans)
  src/api.js              api(path, {method, body, form}) → json; on 401 → location '/login'
  src/auth.jsx            AuthContext {user, setUser}; useAuth()
  src/App.jsx             routes + RoleGate
  src/ui.jsx              Header, NavBar, PublicPanel, ListTitle, SearchBar, Table, Confirm, Receipt, Money, Field
  src/menus.js            menu items per role (design §4)
  src/pages/public/       Units.jsx, UnitDetails.jsx, Guide.jsx, Contact.jsx, About.jsx, Login.jsx, Forgot.jsx
  src/pages/staff/        Applications.jsx, ApplicationView.jsx, AddApplication.jsx, Assume.jsx,
                          Owners.jsx, OwnerView.jsx, Dues.jsx, Records.jsx, LandTitle.jsx,
                          UnitsAdmin.jsx, News.jsx, Requests.jsx, Users.jsx
  src/pages/client/       MyApplications.jsx, MyHome.jsx, MyPayments.jsx, MyRequests.jsx
  src/pages/Account.jsx, Welcome.jsx, Receipt.jsx (route /receipt/:trxId)
  public/img/             logo.png + unit photos (Task 8)
scripts/extract-images.ps1
README.md
```

## API (every later task uses these exact paths)

| Method and path | Roles | Notes |
|---|---|---|
| POST `/api/auth/login` `{email,password}` | public | sets the cookie; returns `{user}` with `mustChangePassword` |
| POST `/api/auth/logout` | any | |
| GET `/api/auth/me` | any | 401 if no session or the account is inactive |
| POST `/api/auth/forgot` `{email}` | public | emails a temporary password; returns `{demo}` |
| GET `/api/units/phases`, `/api/units/models?phase&name&type&from&to`, `/api/units/models/:id` | public | a model includes `houses[]` and the counts total/available/sold |
| POST/PUT `/api/units/models[/:id]` (multipart photos) | it_admin, admin_manager | |
| POST `/api/units/models/:id/houses` `{code}` | it_admin, admin_manager | |
| GET `/api/content/settings`, PUT the same | GET public; PUT it_admin, accounting | |
| GET `/api/content/news`; POST/PUT/DELETE `/api/content/news[/:id]` | GET any logged-in user; writes it_admin | |
| POST `/api/applications/otp` `{email}`, POST `/api/applications/otp/verify` `{email,code}` → `{otpToken}` | liaison | |
| POST `/api/applications` (multipart: form JSON, files, houseId, otpToken or existingUserId) | liaison | → `{application, demo}` |
| POST `/api/applications/avail` `{houseId}` | client | creates a Pending application |
| PATCH `/api/applications/:id/for-payment` | liaison | Pending → For Payment; reserves the house |
| PATCH `/api/applications/:id/cancel` | it_admin, admin_manager | frees the house |
| POST `/api/applications/:id/reservation-payment` `{received}` | accounting | → `{payment}` |
| GET `/api/applications?field&q&from&to`, `/api/applications/:id` | staff; client gets only their own | |
| GET `/api/applications/files/:file` | staff, or the owning client | |
| POST `/api/applications/assume` | liaison | |
| GET `/api/owners?field&q`, `/api/owners/:id` | staff; client gets only their own | |
| GET `/api/owners/land-title`, PATCH `/api/owners/:id/land-title` `{requirementsComplete?, release?}` | liaison | |
| GET `/api/payments/dues?month=YYYY-MM` | it_admin, admin_manager, accounting | |
| POST `/api/payments/pay` `{ownerId, count, received}` | accounting | |
| GET `/api/payments?from&to&q`, `/api/payments/:trxId` | staff; client gets only their own | the receipt data |
| GET/POST `/api/requests`, PATCH `/api/requests/:id` `{action: receive\|resolve\|cancel}` | POST client; PATCH it_admin, admin_manager | |
| GET/PUT `/api/users/me`, PUT `/api/users/me/password` | any | |
| GET/POST `/api/users`, PUT `/api/users/:id`, PATCH `/api/users/:id/deactivate` `{reason}`, PATCH `/api/users/:id/reactivate` | it_admin | |

"Staff" means it_admin, admin_manager, liaison and accounting.

---

### Task 0: Tooling and repo

Node and MongoDB are **not installed** on this machine. Installing them needs the user's OK.

- [ ] **Step 1:** Install Node 20 LTS and MongoDB Community Server with winget: `winget install OpenJS.NodeJS.LTS` and `winget install MongoDB.Server`. Reopen the shell. Expected: `node -v` prints `v20.x` or later, and `Get-Service MongoDB` shows Running.
- [ ] **Step 2:** `git init` in the project root. Add a `.gitignore` covering `node_modules`, `.env`, `server/uploads/*` (keeping `.gitkeep`) and `client/dist`. Commit `docs/` with the message "docs: design and plan".

### Task 1: Server skeleton, models, money rules

**Files:**
- Create: `server/package.json`, `server/.env.example`, `server/src/index.js`, `server/src/app.js`, `server/src/models.js`, `server/src/money.js`
- Test: `server/test/money.test.js`

**Interfaces:**
- Produces:
  - `models.js` exports `User, Phase, UnitModel, House, Application, Owner, Payment, Request, News, Settings, Otp, Counter`, plus `nextId(name: string, prefix: string, pad: number) → Promise<string>`.
  - `money.js` exports:
    - `buildSchedule({financed: int, frequency: 'Monthly'|'Quarterly'|'Annually', years: int, start: Date}) → [{no, dueDate: Date, amount: int, status:'due'}]`
    - `penaltyFor(item, paidOn: Date) → int`
    - `dueItems(schedule, upTo: Date) → items`
    - `PERIODS = {Monthly:12, Quarterly:4, Annually:1}`
  - `app.js` exports the Express `app`. Its error handler sends `{error: message}` with `err.status || 500`.
- Model fields follow design §7. Key constraints:
  - `User.email`: unique, lowercase
  - `House.status`: enum `available|reserved|sold`
  - `Application.status`: enum `Pending|For Payment|Approved|Cancelled`
  - `Owner.schedule`: subdocs `{no, dueDate, amount, status: 'due'|'paid', paidAt, trxId}`
  - `Owner.landTitle`: `{requirementsComplete: Boolean, state: 'NOT RELEASED'|'RELEASED', releasedAt}`
  - `Request.status`: enum `Under Review|In Progress|Resolved|Cancelled`
  - `Otp.expiresAt`: TTL index `expires: 0`

- [ ] **Step 1: Write the failing tests in `money.test.js`**

```js
test('schedule sums exactly to financed, remainder on last', () => {
  const s = buildSchedule({ financed: 100_000_01, frequency: 'Monthly', years: 1, start: new Date(2026,0,10) });
  assert.equal(s.length, 12);
  assert.equal(s.reduce((a,i)=>a+i.amount,0), 100_000_01);
  assert.equal(s[0].amount, 8_333_33); assert.equal(s[11].amount, 8_333_38);
});
test('due date clamps to month end', () => {
  const s = buildSchedule({ financed: 1200, frequency: 'Monthly', years: 1, start: new Date(2026,0,31) });
  assert.deepEqual([s[0].dueDate.getMonth(), s[0].dueDate.getDate()], [1, 28]);
  assert.deepEqual([s[1].dueDate.getMonth(), s[1].dueDate.getDate()], [2, 31]);
});
test('quarterly and annual counts', () => {
  assert.equal(buildSchedule({ financed: 400, frequency:'Quarterly', years: 2, start: new Date(2026,0,1)}).length, 8);
  assert.equal(buildSchedule({ financed: 400, frequency:'Annually', years: 2, start: new Date(2026,0,1)}).length, 2);
});
test('penalty 3% only when late', () => {
  const item = { amount: 10_000_00, dueDate: new Date(2026,2,10) };
  assert.equal(penaltyFor(item, new Date(2026,2,10)), 0);
  assert.equal(penaltyFor(item, new Date(2026,2,11)), 300_00);
});
```

- [ ] **Step 2:** `cd server; npm test`. Expected: FAIL (cannot find `../src/money.js`).
- [ ] **Step 3: Implement `money.js`.** Due date n is `start` plus n×(12/periods) months, on the start's day clamped to the target month's last day. Compute it from the start date every time, never from the previous due date, so Jan 31 gives Feb 28 and then Mar 31. Write `models.js`, `app.js` (json, cookie-parser, `/uploads` static for unit images only, error handler) and `index.js`.
- [ ] **Step 4:** `npm test`. Expected: 4 pass.
- [ ] **Step 5:** Commit: "feat(server): models and money rules".

### Task 2: Auth, mail, account

**Files:**
- Create: `server/src/auth.js`, `server/src/mail.js`, `server/src/routes/users.js`, `server/test/helpers.js`
- Test: `server/test/auth.test.js`

**Interfaces:**
- Produces:
  - `requireRole(...roles)` middleware. With no roles, any logged-in user passes. It sets `req.user` (a fresh DB document; 401 if missing or `status!=='active'`, 403 if the role isn't allowed).
  - `sendMail(to, subject, text) → {demo: text|null}`. With no `SMTP_HOST`, it logs the email and returns `{demo: text}`.
  - `tempPassword() → string`, 10 chars from `crypto.randomBytes`.
  - `helpers.js`:
    - `setup()` starts `MongoMemoryServer` and connects
    - `teardown()`
    - `makeUser(role, overrides) → user`, with password `Passw0rd!`
    - `agentFor(user) → supertest agent` (already logged in)
- Rate limit: an in-memory Map keyed by `ip|email`, 10 failures per 15 minutes, then 429. It carries the comment `shortcut: per-process memory, move to DB if more than one server`.
- The users routes follow the API table. ADD EMPLOYEE creates a user with `tempPassword()` and `mustChangePassword: true`, emails it, and returns `{demo}`. Deactivate needs a non-empty `reason` (else 400), and an admin can't deactivate their own account (400).

- [ ] **Step 1: Write the failing tests.**
  - `login ok sets cookie and me returns user`
  - `wrong password → 401 "Incorrect email or password."`
  - `11th failed login in 15 min → 429`
  - `deactivated user with live cookie → 401 on /api/auth/me` (Review Focus 3)
  - `deactivate without reason → 400`
  - `admin cannot deactivate self → 400`
  - `forgot with unknown email → 404 "Email not found."`
  - `change password with wrong old password → 400`; `new password under 8 chars → 400`
  - `liaison GET /api/users → 403`
- [ ] **Step 2:** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement. Mount `/api/auth` and `/api/users` in `app.js`.
- [ ] **Step 4:** `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit: "feat(server): auth, accounts, users admin".

### Task 3: Units, content, uploads

**Files:**
- Create: `server/src/upload.js`, `server/src/routes/units.js`, `server/src/routes/content.js`
- Test: `server/test/units.test.js`

**Interfaces:**
- Produces:
  - `upload.requirements`: multer disk storage in `server/uploads/req/`, private.
  - `upload.images`: `server/uploads/img/`, public via `/uploads/img`.
  - Both use a `fileFilter` that checks `file.mimetype ∈ {image/jpeg, image/png, application/pdf}` (images: jpeg and png only), a 5 MB `limits.fileSize`, and file names from `crypto.randomUUID()` plus the extension.
  - After upload, check the first bytes (magic number: `FFD8FF` jpg, `89504E47` png, `25504446` pdf). On a mismatch, delete the file and return 400.
- Model search:
  - `name` and `type` are case-insensitive regexes on the **escaped** query.
  - `from`/`to` filter on `dateBuilt`.
  - `phase` filters by phase id.
  - The counts come from the houses.

- [ ] **Step 1: Write the failing tests.**
  - `public can list models filtered by type`
  - `regex chars in search do not crash (q="(")`
  - `client POST model → 403`
  - `png magic accepted`
  - `exe renamed .png → 400 and no file left in uploads/img` (Review Focus 5)
  - `6 MB file → 400`
  - `accounting can PUT settings`; `liaison PUT settings → 403`
  - `news write by admin_manager → 403`
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement and mount `/api/units` and `/api/content`.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit: "feat(server): units, news, contact/about, uploads".

### Task 4: Applications, OTP, reservation payment

**Files:**
- Create: `server/src/routes/applications.js`
- Test: `server/test/applications.test.js`

**Interfaces:**
- Consumes: `nextId`, `buildSchedule`, `sendMail`, `tempPassword`, `upload.requirements`, `requireRole`.
- Produces:
  - `issueReceipt({type, amount, penalty, received, applicationId?, ownerId?, receivedBy, installments?}) → Payment`. This is shared with Task 5, so export it from `src/routes/payments.js`. Create that file here with only this function; Task 5 adds the router.
- Rules:
  - **OTP:** the code is stored only as a sha256 hash in `Otp`. Verify gives a wrong code 400 "Incorrect code!", stops after 5 attempts (429), and expires after 10 minutes. On success it returns `otpToken`, a 15-minute JWT `{email, purpose:'apply'}`.
  - **Create (liaison):**
    1. Hold the house with `House.findOneAndUpdate({_id: houseId, status:'available'}, {status:'reserved'})`. If that returns null, respond 409 "House is no longer available".
    2. For a new user, create the client with a temporary password and email it.
    3. Save the application with status `For Payment`.
    4. If any later step throws, set the house back to `available` and delete any uploaded files.
    5. Marriage cert. is required only if `maritalStatus==='Married'`. The other five requirements are always required.
  - **Avail (client):** status `Pending`. The house is **not** held until the liaison moves it to For Payment, which uses the same conditional hold.
  - **Reservation payment (accounting):**
    1. `received < reservationFee` gives 400 "INSUFFICIENT AMOUNT!".
    2. Set the application to Approved with a conditional update (`status:'For Payment'`). A second call gets 409.
    3. Set the house to `sold`, create the Owner (`financed = price - reservationFee`, schedule starting from today, `ownershipType:'Original'`, `accountState:'Active'`) and issue the receipt.
  - **Cancel:** frees the house (`reserved` back to `available`). An Approved application can't be cancelled (400).

- [ ] **Step 1: Write the failing tests.**
  - `otp wrong code → 400; 6th attempt → 429; expired → 400`
  - `create without otpToken → 400`
  - `two concurrent creates on same house → one 201, one 409` (Review Focus 1; use `Promise.all`)
  - `married applicant without marriage cert → 400`
  - `reservation payment below fee → 400 INSUFFICIENT AMOUNT!`
  - `reservation payment creates owner whose schedule sums to price - fee and house sold`
  - `paying reservation twice → second 409`
  - `receipt numbers are sequential 000001, 000002`
  - `cancel frees house`
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Mount `/api/applications`.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit: "feat(server): applications, OTP, reservation payment".

### Task 5: Owners, payments, land title, assumption

**Files:**
- Create: `server/src/routes/owners.js`
- Modify: `server/src/routes/payments.js` (add the router), `server/src/routes/applications.js` (add `/assume`)
- Test: `server/test/payments.test.js`

**Interfaces:**
- Consumes: `penaltyFor`, `dueItems`, `issueReceipt`.
- Rules:
  - **Pay:**
    1. Take the oldest `count` items whose status is `due`, and compute the total (amount + penalty as of today).
    2. If `received < total`, respond 400 "INSUFFICIENT AMOUNT!".
    3. Run `Owner.updateOne({_id, schedule: {$elemMatch: {no: first.no, status:'due'}}}, {$set: per-item status 'paid'}, ...)`. If `modifiedCount===0`, respond 409 (already paid).
    4. Then `issueReceipt`. The code carries the comment `shortcut: no transaction; crash between update and receipt leaves paid items without record, use a transaction on a replica set`.
  - **Remaining balance:** the sum of the `due` items' amounts.
  - **Dues list:** `due` items with `dueDate <= end of the selected month`, joined with the owner and unit.
  - **Land title release:** only when the balance is 0 and `requirementsComplete`. Otherwise 400.
  - **Assume:**
    1. Needs an existing Active owner, an assuming client (new via OTP, or existing), and the transfer fee.
    2. The new Owner copies the `due` items of the old schedule, with `ownershipType:'Assumed'` and `assumedFrom`.
    3. The old owner's `accountState` becomes `Inactive`.
    4. The transfer fee is a Payment of type `transfer` with remark "Assumption Confirmed".

- [ ] **Step 1: Write the failing tests.**
  - `pay covers oldest first`
  - `late payment adds 3% penalty`
  - `received below total → 400`
  - `same pay twice concurrently → one 200, one 409`
  - `balance after 2 payments = financed - 2 installments`
  - `land title release with balance > 0 → 400`
  - `assume: new owner holds remaining due items, old owner Inactive`
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Mount `/api/owners` and `/api/payments`.
- [ ] **Step 4:** Run. Expected: pass.
- [ ] **Step 5:** Commit: "feat(server): owners, payments, land title, assumption".

### Task 6: Requests and client data scoping

**Files:**
- Create: `server/src/routes/requests.js`
- Test: `server/test/scope.test.js`

**Rules:**
- **Request types:** the 12 strings in design §5, Requests. Any other type gets 400.
- **Status changes:** receive is `Under Review→In Progress`; resolve is `In Progress→Resolved` and sets `resolvedAt`; cancel works from either open state. Any other change gets 400.
- **Client scope:** every client-visible GET in Tasks 4–6 filters by `client: req.user._id`. Another client's id gets 404.

- [ ] **Step 1: Write the failing tests.**
  - `client A GET /api/owners/<B's id> → 404` (Review Focus 2)
  - `client A GET /api/applications/<B's id> → 404`
  - `client A GET /api/payments/<B's trx> → 404`
  - `client A GET B's requirement file → 404`
  - `client list endpoints return only own rows`
  - `resolve before receive → 400`
  - `liaison PATCH request → 403`
  - `unknown request type → 400`
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Mount `/api/requests` and fix any scope gaps the tests reveal.
- [ ] **Step 4:** Run the whole suite. Expected: all pass.
- [ ] **Step 5:** Commit: "feat(server): requests; client scoping".

### Task 7: Seed data and images

**Files:**
- Create: `scripts/extract-images.ps1`, `server/src/seed.js`, `client/public/img/*`

- [ ] **Step 1:** `extract-images.ps1 -Deck <UNREGISTERED deck path> -Out client/public/img` copies `ppt/media/*` out of the pptx (a zip). Pick the logo and one photo per model by looking at the exported slide PNGs. Name them `logo.png` and `<model-lowercase>.jpg`. Delete any media not used.
- [ ] **Step 2: `seed.js`** drops the DB, then creates:
  - users (it_admin `martin@severs.test`, admin_manager `balito@severs.test`, liaison `antonio@severs.test`, accounting `kristian@severs.test`, client `juan@severs.test`, all with password `Passw0rd!`)
  - phases 1–3 (Pagadian City, Zamboanga Del Sur), each with the deck's Utilities & Services text (Electric: Zamzureco, Water: Pamana Waters, Trash: Daily Pickup) and Community Rules text (Pet Allowed, Quiet Hours 10:30 PM – 5:30 AM, Amenities: Playground)
  - the deck's models, with prices from the decks: Zaara Rowhouse ₱650,000 / fee ₱5,000 / 40 years / monthly, Zuri, Zyrell, Sheena, Ziva, Zaria, Amara, Zoya, Zeina, Mora, Nova, Sora, Tanza, Aimee, Paniqui, Angeli and Zaragoza. Each has 3–10 houses (Z-01…).
  - sample applications in each status
  - two Owners with partly paid schedules (one with a late payment), one with a fully paid schedule for the land title
  - requests in each status
  - the deck's two news posts, and the Contact/About settings text from the decks

  It goes through the same model code as the API, so schedules come from `buildSchedule`.
- [ ] **Step 3:** `npm run seed`. Expected: prints counts per collection and exits 0.
- [ ] **Step 4:** Commit: "feat: seed data and deck images".

### Task 8: Client shell, public pages, login

**Files:**
- Create: `client/*` (package.json, vite.config.js, index.html, src/main.jsx, index.css, api.js, auth.jsx, App.jsx, ui.jsx, menus.js, pages/public/*, pages/Welcome.jsx, pages/Account.jsx)

**Interfaces:**
- `api(path, opts) → Promise<json>`. It throws `Error(body.error)` on a non-2xx response, and on a 401 it clears the user and navigates to `/login`.
- `<RoleGate roles={[...]}>` wraps each staff and client route. A wrong role is redirected to `/home`.
- `ui.jsx` components, with the props each later page uses:
  - `<ListTitle>text</ListTitle>`
  - `<SearchBar fields={[{value,label}]} onSearch={({field,q,from,to})=>…} dates />`
  - `<Table cols={[{key,label,render?}]} rows={[]} onRow? />`
  - `<Confirm open text onYes onNo />`
  - `<Money value={centavos} />`
  - `<Receipt payment />`
  - `<Field label value />`
- Login with `mustChangePassword` goes to `/account?change=1`.

- [ ] **Step 1:** Scaffold with Vite and add Tailwind 4. A root `dev.js` (about 10 lines, using `child_process.spawn` with `shell:true` and `stdio:'inherit'`) starts `npm --prefix server run dev` and `npm --prefix client run dev`, and stops both when either exits. The root `package.json` has `"dev": "node dev.js"`. This adds no new dependency.
- [ ] **Step 2:** Build the public pages against design §3 and §5 Public: Units with all 5 search modes, UnitDetails, Guide, Contact, About, Login, Forgot (shows the `demo` box when the API returns `demo`).
- [ ] **Step 3: Manual check.** Open http://localhost:5173 and compare it side by side with `UNREGISTERED-002.png` and `-088.png`: the header, panel and cards match. Logging in as each seeded user shows "WELCOME BACK …" and the right menu from design §4. Logout shows its confirm.
- [ ] **Step 4:** Commit: "feat(client): shell, public pages, login".

### Task 9: Staff pages

**Files:**
- Create: `client/src/pages/staff/*`, `client/src/pages/Receipt.jsx`

- [ ] **Step 1: Applications.**
  - List with all search fields, and View (the form, requirement files, applied unit).
  - **AddApplication (liaison):** a 7-step wizard per design §5.
    - Photo uses `<input type=file accept="image/*" capture>`, plus Take Photo via `getUserMedia` drawn to a canvas.
    - The house grid shows AVAILABLE/SOLD/RESERVED, and only available houses can be clicked.
    - The terms text is the deck's 9 lines.
  - **Assume (liaison):** the assumption form, plus the printable agreement (deck text).
  - PAY on a For Payment application (accounting) opens a dialog with Amount Due and Amount Received, then Confirm, then `/receipt/:trxId`.
  - Cancel (it_admin, admin_manager). PRINT (liaison).
- [ ] **Step 2: Owners, Dues, Records, LandTitle.**
  - OwnerView has tabs: Owner's Info, Houses, Amortization Schedule, Transaction History, Land Title, Assume Details.
  - Dues has month and year selectors, PAY (accounting) with "Months to pay", and PRINT with "Prepared by" and a timestamp.
  - Records has From–To and TOTAL, and clicking a row opens that owner's payment history.
  - Receipt.jsx: print layout per the deck's OFFICIAL RECEIPT.
- [ ] **Step 3: UnitsAdmin, News, Requests, Users.**
  - UnitsAdmin: phase, then model cards with counts, then the house grid. ADD UNIT and edit, and add houses.
  - News: create, edit and delete for it_admin, with confirms.
  - Requests: RECEIVE, RESOLVE, CANCEL for it_admin and admin_manager.
  - Users: LIST OF ALL USERS, ADD EMPLOYEE, EDIT, DEACTIVATE with a reason, REACTIVATE.
  - Contact and About editing for it_admin and accounting.
- [ ] **Step 4: Manual walkthrough with seeded data.**
  1. The liaison adds an application for a new applicant (the OTP shows in the demo box) and picks house Z-02.
  2. The accounting officer pays the reservation, and the receipt is 000001 or the next number.
  3. The owner appears with a schedule.
  4. The accounting officer pays 2 months, and the balance drops.
  5. The IT Admin deactivates the liaison, and the liaison's open tab is sent to login on the next click.
- [ ] **Step 5:** Commit: "feat(client): staff pages".

### Task 10: Client pages and README

**Files:**
- Create: `client/src/pages/client/*`, `README.md`

- [ ] **Step 1:**
  - MyApplications: list, plus view form and view unit.
  - MyHome: list, then details with Mortgage Info, schedule, Utilities & Services, Community Rules.
  - MyPayments: search and view receipt.
  - MyRequests: ADD with the 12 types, plus a status list.
  - Home/Units for clients shows AVAIL NOW!, which leads to a Pending application.
- [ ] **Step 2: README.**
  - Requirements: Node 20+ and MongoDB.
  - Setup: `npm install` in both folders, then copy `.env.example` to `.env`.
  - Gmail app-password setup, or leave SMTP blank for demo mode.
  - `npm run seed`, `npm run dev`, `npm test`.
  - The table of demo logins.
- [ ] **Step 3: Manual check.** Juan logs in, sees his home and schedule, and his payments match the accounting Records totals for him. He submits a request; the admin manager receives and resolves it; Juan sees it Resolved with a date.
- [ ] **Step 4:** Run `cd server; npm test`. Expected: all pass. Commit: "feat(client): client pages; README".
