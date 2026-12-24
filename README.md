# UNLOOP

**UNLOOP** is an intelligent youth wellness and prevention platform focused on early support, personalised guidance, inspiring stories, positive communities, buddy challenges, and healthy habit building.

## Key Features
- **Wellbeing Check-Ins:** Private daily mood, energy, focus, and reflection tracking.
- **Daily Missions & XP:** Wellness missions with server-side XP calculation and badges.
- **Community Stories:** Safe story feed supporting anonymous posting via a dedicated view.
- **Personal Connections:** Secure member discovery and mutual connection requests.
- **Buddy Groups & Chat:** Accountability groups with member-only messaging.

## Tech Stack
- **Frontend:** React (in `/frontend`)
- **Backend & Database:** Supabase (PostgreSQL, Row Level Security, triggers, views, Auth)

## Security & Privacy
- Strict Row Level Security (RLS) enabled across all tables.
- Owner-only access for `profiles` and `wellbeing_checkins`.
- Dedicated views (`community_stories_feed`, `community_directory`) protect user privacy and anonymous posts.
- Server-side triggers and functions handle XP rewards and badge unlocks.

## Team / Contributors
- **Backend & Database:** [@Dilip-Kanipakam](https://github.com/Dilip-Kanipakam)
- **Frontend:** [@Krishnanjali-coder](https://github.com/Krishnanjali-coder)

