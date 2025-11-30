
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ucnlyceolcurfxbohoak.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjbmx5Y2VvbGN1cmZ4Ym9ob2FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0NzMwNzEsImV4cCI6MjA4MDA0OTA3MX0.F2V3hj9wN0hFjVBdwba23uD-BI3Mi6HCoqr3xB-IbVs';

export const supabase = createClient(supabaseUrl, supabaseKey);
