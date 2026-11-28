import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'PASTE_YOUR_PROJECT_URL_HERE';
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'PASTE_YOUR_PUBLISHABLE_KEY_HERE';

export const supabase = createClient(supabaseUrl, supabasePublishableKey);
