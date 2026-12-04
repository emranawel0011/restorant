window.SavoriaSupabase = {
  client: null,

  init() {
    const config = window.SUPABASE_CONFIG || {};
    if (!config.url || !config.anonKey || typeof window.supabase === "undefined") return null;
    this.client = window.supabase.createClient(config.url, config.anonKey);
    return this.client;
  },

  connected() {
    return Boolean(this.client);
  }
};
