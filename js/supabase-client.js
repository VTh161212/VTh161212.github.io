import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://rtcngdzefidortpnzrva.supabase.co';
// Browser clients may use only the publishable key; never put a service-role key here.
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_uEqKJ0hFCE3g9LRKvqyqiw_5CabcoTe';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
