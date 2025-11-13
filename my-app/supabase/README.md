# Supabase Configuration

Placeholder to add real supabase config later

# Supabase placeholder

This folder is a placeholder for future Supabase integration.

Planned contents:
- supabaseClient.js  (init with createClient(SUPABASE_URL, SUPABASE_ANON_KEY))
- auth adapter that maps the real Supabase calls:
    - register(email, password)
    - login(email, password)
    - logout()
  which will replace src/services/mockSupabase.js

When ready, copy these files into src/services and update imports.
