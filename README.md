# KeyClicker

A typing trainer that takes people from noob to pro. It's built with plain HTML, CSS and JavaScript, and uses Appwrite for accounts and data. Appwrite Cloud's free plan is enough to start.

## What's inside

| File | What it is |
|---|---|
| `index.html` | Welcome page with the hero, features, "how it works", blog cards and calls to action |
| `login.html`, `signup.html` | Log in (with username **or** email), and create an account with the icon picker (15 icons + colours, file upload, or camera) |
| `forgot.html`, `reset.html` | Forgot password: sends an email link, then lets the user choose a new password |
| `verify.html` | The page the confirmation email links to; it confirms the account |
| `dashboard.html` | Home after login: level ring, stats, next lesson, unlocks and recent activity |
| `lessons.html`, `lesson.html` | 36 fixed lessons (Noob → Pro) plus endless Legend lessons, with an on-screen keyboard |
| `tests.html` | Typing tests: 1, 2, 3 and 5 minutes, or 1, 2 and 3 pages |
| `progress.html` | Speed and accuracy charts, trickiest-keys heat map, and personal tips |
| `achievements.html` | 23 badges with progress bars, plus daily and win streak records |
| `shop.html` | Spend clickers on icon packs, race car skins, themes and distraction packs |
| `friends.html` | Friends leaderboard (clickers, best WPM, wins); search by username, add or remove friends, accept requests, and challenge friends |
| `competitions.html` | Live races against friends, optional fun distractions, win streaks, and a practice race vs KeyBot |
| `settings.html` | Change username, email, password, icon, language and theme; log out; delete account |
| `about.html`, `privacy.html` | About and privacy pages (every page's footer links to these, plus the support email) |
| `js/config.js` | **Put your Appwrite settings here** |
| `js/i18n.js` | All text in 9 languages (English, Spanish, French, Italian, Polish, Russian, Ukrainian, Hindi, Chinese) |
| `js/api.js` | All the Appwrite calls (plus a demo mode) |

## Try it now (demo mode)

Open `index.html` through any local web server, for example by running `npx serve` in this folder or using the VS Code "Live Server" extension.
While `js/config.js` still has the placeholder keys, everything is saved in your browser only. The "check your email" step has a button that simulates clicking the link.

## Go live with Appwrite (free)

A parent or guardian needs to create the Appwrite account and accept its terms. After that, you can do the steps.

### 1. Project
1. Go to **https://cloud.appwrite.io**, sign up, and create a project called `KeyClicker` (Free plan).
2. On the project's **Overview**, click **Add platform → Web**. Set the hostname to your GitHub Pages address, e.g. `yourname.github.io`. Add a second Web platform with `localhost` if you want to test on your computer.
3. Open **Settings**. Copy the **API Endpoint** and **Project ID** into `js/config.js`.
4. Under **Auth → Settings**, make sure **Email/Password** is enabled. It's on by default. Appwrite sends the confirmation and password-reset emails itself.

### 2. Database
Go to **Databases → Create database**, set the **Database ID** to `keyclicker`, then create the 5 tables below.

For **every** table:
- The **Table ID** must be exactly the name shown.
- Under the table's **Settings → Permissions**, add role **Users** with only **Create** ticked.
- Under **Settings**, turn **Row security** ON. Each row then carries its own permissions, which the site sets automatically.

Add the columns with **Add column**, using the exact keys. Mark them **required** only where it says "required". Add the indexes on the **Indexes** tab.

| Table ID | Columns | Indexes |
|---|---|---|
| `profiles` | `username` varchar 20 (required), `username_lower` varchar 20 (required), `data` mediumtext | **unique** on `username_lower` |
| `usernames` | `uid` varchar 36 (required), `email` varchar 320 (required) | none |
| `results` | `user_id` varchar 36 (required), `kind` varchar 10 (required), `data` text | key on `user_id`, key on `kind` |
| `friendships` | `requester` varchar 36 (required), `addressee` varchar 36 (required), `status` varchar 20 (required) | key on `requester`, key on `addressee` |
| `matches` | `challenger` varchar 36 (required), `opponent` varchar 36 (required), `status` varchar 20 (required), `info` text, `started` boolean (default false), `c_prog` varchar 100, `o_prog` varchar 100, `c_result` varchar 100, `o_result` varchar 100, `winner` varchar 36, `c_settled` boolean (default false), `o_settled` boolean (default false) | key on `challenger`, key on `opponent` |

### 3. Finish
1. Optional: under **Auth → Templates**, edit the verification and password-recovery emails. Set the sender name to KeyClicker and the reply-to address to supportkeyclicker@gmail.com.
2. Upload the updated `js/config.js` to GitHub.
3. Test it: create an account, click the email link, log in, finish a lesson, add a friend.

### APIs used

- **Appwrite Auth** for sign-up, email confirmation (`verify.html`), login, password reset (`reset.html`) and email changes
- **Appwrite Databases (tables)** for profiles, results, friends and races
- **Appwrite Realtime** for live race progress and instant notifications
- **No paid APIs.** Translations are built in, icons come from the bundled Lucide library (`js/vendor`), and the camera uses the browser's built-in camera access.

## Game rules (easy to change)

- **Levels:** going from level *L* to *L+1* takes `100 + 50 × (L−1)` clickers. There's no level cap.
- **Clickers per lesson:** `(10 + 2 × lesson) × accuracy + WPM ÷ 2`. Retrying a passed lesson earns half; a failed attempt earns a quarter.
- **Unlocks:** competitions unlock at level 3 and distraction races at level 5. You can change these in `js/config.js`. A friend who is invited to a race can join even below level 3.
- **Race winner:** the higher `WPM × accuracy` wins.
- **Two streaks in the top bar:** the green calendar is the *daily practice streak* (days in a row with at least one lesson or test). The orange trophy is the *competition win streak* (races won in a row).
- **Typing tests** earn up to 80 clickers: `WPM × accuracy × minutes ÷ 2`.
- **Shop:** prices are in `js/game.js` (`G.SHOP`). Spending clickers never lowers your level.

## Good to know

- **Logging in with a username** works through the `usernames` table, which pairs each username with its email and can be read by anyone. Someone who knows a username could look up that email. If that matters to you, require email login instead.
- **Scores and shop purchases are calculated in the browser.** Each player can only change their own profile, but a determined player could edit their own score or clickers. That's normal for a free game like this. Real anti-cheat needs Appwrite Functions.
- **Changing your password from Settings** sends you a secure email link, because Appwrite needs either the old password or an email check. **Changing your email** asks for your current password.
- **Deleting an account** removes the player's data and switches their login off.
- **Profile photos** are resized to 160×160 and stored with the profile. You don't need to set up file storage.
