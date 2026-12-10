/* ===========================================================
   KeyClicker configuration
   1. Create a project at https://cloud.appwrite.io
   2. Copy the API endpoint and Project ID (Project → Settings)
      into APPWRITE below.
   3. Create the database and tables listed in README.md.
   While projectId is still "YOUR_PROJECT_ID", the site runs in
   DEMO MODE (everything is saved only in this browser).
   =========================================================== */
window.KC_CONFIG = {
  APPWRITE: {
    endpoint: "https://nyc.cloud.appwrite.io/v1",
    projectId: "6b19faa7000008cd26ca",
    databaseId: "keyclicker",          // the Database ID (shown next to the database name)
    // Table IDs (shown next to each table's name in Appwrite)
    tables: {
      profiles: "profiles",
      usernames: "usernames",
      results: "results",
      friendships: "friendships",
      matches: "matches"
    }
  },

  SUPPORT_EMAIL: "supportkeyclicker@gmail.com",
  COMPANY: "KeyClicker",

  // Level needed to unlock features
  UNLOCKS: {
    competitions: 3,
    distractions: 5
  }
};
