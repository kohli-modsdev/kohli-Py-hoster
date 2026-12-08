# ᴋᴏʜʟɪ ᴍᴏᴅꜱ — VPS PANEL

> Ultra-premium Telegram Mini Web App for hosting Python / JavaScript bots 24/7.
> Single dark theme · Neon glassmorphism · Scanner animations · OTP login · Auto module install · Bulk Firebase management.

---

## Features

### User Panel
- **OTP Login** — bot sends a 6-digit OTP to your Telegram; auto-fetched User ID
- **Overview dashboard** — live stats + animated system scanner
- **Upload** — `.py` / `.js` / `.zip` with auto module install (pip) and requirements.txt support
- **File manager** — Start / Stop / Restart / Delete / Live Logs
- **Profile** — plan status, file count, limits
- **Plans** — UPI payment flow (15 / 30 / 90 days)
- **Support** — direct admin contact

### Admin Panel (Owner only)
- Run all scripts at once
- Lock / Unlock panel
- Broadcast message to all users
- View all users + all hosted files
- **Firebase Manager**:
  - Bulk add (paste multiple `name|json_config` lines)
  - Add single config
  - Remove all configs in one click
  - Remove / view individual configs

### Design
- Single dark theme (cyan + purple neon)
- Glassmorphism cards with backdrop blur
- Animated background grid + floating glows
- Scanner sweep animation on dashboard
- Custom fonts: **Space Grotesk**, **Inter**, **JetBrains Mono**, **Orbitron**
- Fixed header + sticky nav
- Fully responsive (mobile-first for Telegram WebApp)

---

## Deploy on Render

### 1. Push to GitHub (done)
### 2. Create Render Web Service
- New → Web Service → connect this repo
- Runtime: Python 3
- Build: `pip install -r requirements.txt`
- Start: `python main.py`

### 3. Set Environment Variables
| Key | Value |
|-----|-------|
| `BOT_TOKEN` | your Telegram bot token |
| `OWNER_ID` | `7741897793` |
| `WEB_APP_URL` | your Render URL (HTTPS) |
| `LOG_CHANNEL_ID` | `-1003783686802` |
| `PROOF_CHANNEL_ID` | `@payoutofkohlibotsss` |
| `FORCE_JOIN_CHANNELS` | `@botsbykohli` |
| `UPI_ID` | `vikasdev@fam` |

### 4. BotFather Web App Config
1. @BotFather → /mybots → your bot → Bot Settings → Menu Button → Configure
2. Set URL to your Render URL
3. Also set Domain under Web App settings

### 5. Open the panel
- Start bot → tap **🚀 Open VPS Panel**
- User ID auto-fetched → tap **SEND LOGIN OTP**
- Bot sends 6-digit OTP to your chat
- Enter OTP → logged in

---

© ᴋᴏʜʟɪ ᴍᴏᴅꜱ — built for premium bot hosting.
