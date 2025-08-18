import { createClient } from "@supabase/supabase-js"

const supabaseUrl = "https://pyfwslktrunfvqsbuzmp.supabase.co"
const supabaseAnonKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB5ZndzbGt0cnVuZnZxc2J1em1wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU0NzkzOTcsImV4cCI6MjA3MTA1NTM5N30.xr2NkbDW95ZX8iahqYktOYiGjlCWOAeKoeHTaOQ85N0"
const supabaseServiceRoleKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB5ZndzbGt0cnVuZnZxc2J1em1wIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTQ3OTM5NywiZXhwIjoyMDcxMDU1Mzk3fQ.jPVBXswgLfru_YxHnNdjGr_bFzJ-iVl9OaRM97Jv_DA"

// Create client for public operations
export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Create admin client for admin operations using service role key
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey)

export const isSupabaseConfigured = true
