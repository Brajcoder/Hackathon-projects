
# EventHub

**A centralized college event management platform built with Next.js, TypeScript, and Supabase.**

EventHub simplifies college event management by bringing event discovery, registrations, attendance tracking, QR-based check-ins, and certificate management into one platform.

It provides dedicated experiences for students, organizers, volunteers, and administrators through role-based access.

---

## Features

### Student
- Browse published college events.
- Register for individual and team events.
- View and manage event registrations.
- Join available event waitlists.
- Cancel eligible registrations.
- Access QR-based event passes.
- View attendance records and earned certificates.
- Submit and manage event feedback.
- View platform notifications.

### Organizer
- Create and manage events.
- Manage event registrations.
- Monitor event participation and attendance.
- Check in attendees using QR passes.
- Issue certificates to eligible attendees.
- Review event feedback.

### Volunteer
- Scan QR passes and check in attendees.
- Access check-in functionality according to assigned permissions.

### Administrator
- View platform statistics and activity.
- Manage users and platform roles.
- Monitor events and registrations.
- Manage event publishing and administration.
- Review feedback, reports, and waitlists.

---

## Tech Stack

| Category | Technology |
|---|---|
| Frontend | Next.js, React |
| Language | TypeScript |
| Styling | CSS |
| Backend and Database | Supabase |
| Authentication | Supabase Auth |
| Deployment | Vercel |
| Version Control | Git and GitHub |

---

## Project Structure

```text
Hackathon-projects/
├── app/
│   ├── admin/
│   ├── auth/
│   ├── certificates/
│   ├── check-in/
│   ├── dashboard/
│   ├── forgot-password/
│   ├── login/
│   ├── my-achievements/
│   ├── my-feedback/
│   ├── my-registrations/
│   ├── notifications/
│   ├── organizer/
│   ├── register/
│   └── signup/
├── lib/
│   └── supabase/
├── public/
├── supabase/
│   └── migrations/
├── .gitignore
├── package.json
└── README.md
```

---

## Getting Started

### Prerequisites

Make sure you have:

- Node.js (LTS recommended)
- npm
- Git
- A configured Supabase project

### 1. Clone the repository

```bash
git clone https://github.com/buildwithhina/Hackathon-projects.git
cd Hackathon-projects
```

### 2. Install dependencies

```bash
npm ci
```

**Windows PowerShell users:** If PowerShell blocks `npm.ps1` because of the execution policy, use:

```powershell
npm.cmd ci
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

Add the following variables using the values from your Supabase project:

```env
NEXT_PUBLIC_SUPABASE_URL=https://qhnboxqvranuvzxginem.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

You can find the project URL and API keys in your Supabase project settings.

**Security requirements:**
- Never commit `.env.local` or other files containing secrets.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser-side code.
- Keep the service-role key server-side and use it only for trusted server operations.
- Never prefix the service-role key with `NEXT_PUBLIC_`.

### 4. Configure Supabase

EventHub uses Supabase for authentication, database operations, and role-based access control.

**Important database setup information**

The repository contains incremental database migrations, not a complete fresh-database bootstrap.

The existing migrations depend on an already initialized EventHub database schema and some pre-existing database objects. They do not contain every original table and function definition required to create the entire application database from an empty Supabase project.

For the existing configured EventHub database:
- Preserve the existing database schema.
- Review migration history.
- Apply only migrations that have not already been applied.

For a new Supabase project:
- Obtain the complete base database schema.
- Obtain the missing database function definitions.
- Configure the required policies, functions, and permissions.
- Review and apply the incremental migrations in the appropriate order.

Do not assume that running the migrations in this repository alone will produce a fully working database from scratch.

### 5. Configure Supabase Authentication

In your OAuth provider settings, register this authorized redirect URI

```text
https://qhnboxqvranuvzxginem.supabase.co/auth/v1/callback
```

In Supabase Authentication, set the Site URL to `https://eventhub-zeta-khaki.vercel.app` and allow the redirect URLs below.

For local development, add:

```text
http://localhost:3000/auth/callback
http://localhost:3000/forgot-password
```

For production, add:

```text
https://eventhub-zeta-khaki.vercel.app/auth/callback
https://eventhub-zeta-khaki.vercel.app/forgot-password
```

Set `NEXT_PUBLIC_SITE_URL` to override the production domain. Local and preview builds use the browser origin by default.

Set the Supabase Site URL to the appropriate production application URL.

If Google login is enabled:
1. Enable the Google provider in Supabase.
2. Configure its required client credentials.
3. Add the callback URL provided by Supabase to your Google OAuth application's authorized redirect URIs.

### 6. Run the development server

```bash
npm run dev
```

On Windows PowerShell:

```powershell
npm.cmd run dev
```

Open the application at:

```text
http://localhost:3000
```

---

## Database Migrations

Migration files are maintained in:

```text
supabase/migrations/
```

The repository includes incremental database changes for:

- Event flow and access policies
- Security hardening
- Admin role management
- Admin event management
- Waitlist and registration cancellation
- Event feedback
- Feedback identity and editing
- Waitlist promotion safeguards
- Certificate issuance ownership restrictions

**Before applying a migration:**
- Review the SQL file.
- Check whether it has already been applied.
- Verify that the required database objects exist.
- Take an appropriate database backup before production schema changes.

Avoid applying an already-executed migration again without checking its effects.

---

## Build and Quality Checks

Run the linter:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

Run the production server locally after building:

```bash
npm run start
```

For Windows PowerShell:

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd run start
```

---

## Deployment on Vercel

EventHub can be deployed using Vercel's Next.js integration.

### 1. Import the GitHub repository

1. Open [Vercel](https://vercel.com/).
2. Sign in or create an account.
3. Select **Add New Project**.
4. Import the repository:

   `buildwithhina/Hackathon-projects`

5. Keep the Root Directory set to the repository root.
6. Select Next.js as the framework if it is not detected automatically.

### 2. Configure environment variables

Open:

**Vercel → Project Settings → Environment Variables**

Add the following variables:

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Private Supabase service-role key |

Use the correct values for the Supabase project connected to the deployment.

Add the variables to the environments where the application will run, such as Production and Preview.

Never expose the service-role key through a public environment variable.

### 3. Deploy the application

1. Save the environment variables.
2. Start the Vercel deployment.
3. Wait for the production build to complete.
4. Open the generated deployment URL.
5. Check the deployment logs if the build fails.

### 4. Configure production authentication URLs

After deployment, return to Supabase Authentication settings.

Update:

- **Site URL:** `https://eventhub-zeta-khaki.vercel.app`
- **Redirect URLs:** Add your production callback URL.

```text
https://eventhub-zeta-khaki.vercel.app/auth/callback
https://eventhub-zeta-khaki.vercel.app/forgot-password
```

If you configure a custom domain, add its callback URL too.

### 5. Verify the deployment

Test the deployed application using the production URL and the connected Supabase project.

If you update environment variables, trigger a new deployment so the changes take effect.

---

## Production Verification Checklist

Use test accounts and test events to verify the important application flows.

### Authentication
- [ ] Sign up with a new account.
- [ ] Log in and log out.
- [ ] Test password reset.
- [ ] Test Google login if enabled.
- [ ] Verify authentication redirects.

### Student Experience
- [ ] Browse published events.
- [ ] Register for an event.
- [ ] Test team registration where applicable.
- [ ] Verify QR pass generation.
- [ ] View and manage registrations.
- [ ] Test waitlist and eligible cancellation flows.
- [ ] Submit event feedback.
- [ ] View notifications and achievements.

### Organizer and Volunteer Experience
- [ ] Create and manage an event.
- [ ] Review event registrations.
- [ ] Test authorized QR check-in.
- [ ] Verify attendance records.
- [ ] Issue certificates after an event ends.
- [ ] Verify organizer and volunteer access restrictions.

### Administrator Experience
- [ ] Review platform statistics.
- [ ] Manage users and roles.
- [ ] Review events and registrations.
- [ ] Test event publishing and administration.
- [ ] Review feedback, reports, and waitlists.

### Certificates
- [ ] Verify certificate eligibility.
- [ ] Open an issued certificate.
- [ ] Test certificate code copying.
- [ ] Test certificate downloading.
- [ ] Verify public certificate verification.

---

## Security

EventHub uses Supabase authentication and database access controls to support secure application workflows.

Important security practices:

- Keep private environment variables out of version control.
- Keep service-role credentials server-side.
- Use Row Level Security (RLS) policies to protect database access.
- Restrict privileged database operations to authorized users.
- Validate permissions before administrative operations.
- Apply database migrations carefully.
- Configure production authentication redirect URLs correctly.

Security-sensitive database functions and role permissions should be reviewed whenever the application or database schema changes.

---

## Repository

**GitHub:**  
https://github.com/buildwithhina/Hackathon-projects

**Project:** EventHub — College Event Management Platform

Built with Next.js, TypeScript, and Supabase.
