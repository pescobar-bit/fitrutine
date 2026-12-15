// Configuración pública de Supabase para FitRutine. Esta clave puede usarse en el navegador.
const SUPABASE_URL = "https://uhkwrbluxuiyxsgiozsy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_YbW2biWfSx-s2rkB16lvow_nmxRdERY";

// El cliente usa la clave pública; las políticas RLS deben proteger los datos por usuario.
// Nunca se debe incluir aquí una clave service_role privada.
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
