# UNLOOP
**Break the Cycle. Reclaim Your Future.**

UNLOOP is a youth-focused substance-use prevention and recovery support platform designed for young people who are struggling to control or quit harmful habits such as smoking and alcohol consumption.

It provides a safe, supportive, and non-judgmental environment where young people can track their progress, build healthier habits, connect with supportive peers, share recovery experiences, and access personalised guidance and trusted support resources.

UNLOOP aims to encourage early intervention, support individuals throughout their journey towards change, and help young people regain control of their choices and build healthier futures.

## Our Mission

To help young people recognise harmful consumption patterns, find the support they need, and take meaningful steps towards breaking the cycle of substance use.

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
