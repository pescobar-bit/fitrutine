// Configuracion publica de Supabase para FitRutine.
const SUPABASE_URL = "https://uhkwrbluxuiyxsgiozsy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_YbW2biWfSx-s2rkB16lvow_nmxRdERY";

// Cliente publicable: nunca se debe incluir aqui una clave service_role.
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
