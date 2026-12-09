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
    endpoint: "https://cloud.appwrite.io/v1",   // use the endpoint shown in your project settings
    projectId: "YOUR_PROJECT_ID",
    databaseId: "keyclicker"                    // the Database ID you create
  },

  SUPPORT_EMAIL: "supportkeyclicker@gmail.com",
  COMPANY: "KeyClicker",

  // Level needed to unlock features
  UNLOCKS: {
    competitions: 3,
    distractions: 5
  }
};
