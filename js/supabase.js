
const SUPABASE_URL = "https://qekqlqelroinmihzgwpp.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Lt9pUiZo2sFkqYPmA5fjEg__3sA2ufP";

const { createClient } = supabase;

window.supabaseClient = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log("Supabase connected successfully.");
