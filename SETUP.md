# Baseplate Arena: setup (about 5 minutes)

> **Updating from an older version?** Run `supabase/arena.sql` again (step 1). It adds Battle Royale rewards, outfits, prices and admin tools, and it won't touch anyone's progress. Then upload all the files again (step 2).

Arena uses the **same Supabase project as Fight On A Baseplate**. Players use one account for both games, and friends and admins are shared too.

## 1. Add the Arena tables to Supabase
1. Open your Supabase project, then go to **SQL Editor** and click **New query**.
2. Open `supabase/arena.sql`, copy **all** of it, paste it in and click **Run**.
   - The BedWars `setup.sql` must already have been run. It has, if BedWars works.
   - It's safe to run it again later. It won't wipe anyone's progress.
3. You should see **"Success. No rows returned"**.

The keys in `js/config.js` are already filled in for your project, so there's nothing to edit.

## 2. Put it on GitHub Pages
1. On GitHub, click **New repository**. Name it something like `baseplate-arena`, make it **Public**, and click **Create**.
2. Click **uploading an existing file**.
3. Unzip the zip, then drag **everything inside the folder** into GitHub: `index.html`, `README.md`, `SETUP.md` and the `css`, `js` and `supabase` folders.
   - `index.html` must sit at the top level of the repo, not inside another folder.
   - You should have **29 files**: 1 html, 1 css, 24 js, 1 sql and 2 md.
4. Click **Commit changes**.
5. Go to **Settings → Pages**. Under "Branch" pick **main** and **/(root)**, then click **Save**.
6. Wait about a minute. Your game will be at `https://YOUR-NAME.github.io/baseplate-arena/`.

(You can use Vercel instead: **Add New → Project**, import the repo, then click **Deploy**. No settings are needed.)

## 3. Admin
Your admin account from BedWars is already an admin here.
- The **🛠️ Admin** button appears on the right side of the lobby.
- **Quick tools:** one click gives you (or any player) +1,000,000 coins, unlocks everything, or makes every gun ★5.
- From there you can reset a player's password (this works for both games), give credits or XP, unlock any gun, scope or camo, set gun upgrade levels, ban players, and make other admins.

## Updating later
Upload the changed files to the same repo with **Add file → Upload files**. Upload over the old ones, and keep the same folder.
