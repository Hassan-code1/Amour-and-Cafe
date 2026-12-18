# Amour Café — Admin & Manager Setup Guide

## 1. Hidden Login Route
The staff sign-in page is intentionally unlinked from the public navbar and footer. Navigate directly to:
- `/admin/login`

Automatic role-based redirect after sign-in:
- `role = 'admin'` → `/admin/dashboard` (Analytics, Order Ledger, Manager Creation & Roster)
- `role = 'manager'` → `/admin/operations` (Today's Orders, Table Reservations, Menu Add/Remove)

---

## 2. Creating the First Admin Account (Manual Supabase Auth Promotion)
1. Open your **Supabase Dashboard → Authentication → Users** and click **Add User → Create new user**.
2. Enter the owner's email and a strong password, and check **Auto Confirm User**.
3. Open **SQL Editor** in Supabase and run the SQL below (replacing the email and display name):

```sql
insert into public.staff_profiles (id, full_name, email, role, is_active)
select
  id,
  'Amour Café Owner',
  email,
  'admin',
  true
from auth.users
where lower(email) = lower('admin@amourandcafe.in')
on conflict (id) do update
set
  full_name = excluded.full_name,
  role = 'admin',
  is_active = true;
```

4. Sign in at `/admin/login` using that email and password. You will be redirected straight to `/admin/dashboard`.

---

## 3. Creating Manager Accounts
Once logged in as an `admin`, open the **Manager Roster & Access** panel on `/admin/dashboard`:
1. Enter `Full Name`, `Email`, and a `Temporary Password` (minimum 12 characters).
2. Submit to create the Supabase Auth user and `staff_profiles` row (`role = 'manager'`) via `POST /api/v1/admin/managers` (powered by the server-side Supabase Service Role key so the Admin session stays active).
3. Use the **Active / Disabled** toggle on any manager row to immediately grant or revoke operational console access.
