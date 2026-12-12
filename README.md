# APEX // ICONS

**A global social network for Porsche people.** Watch the best Porsche videos from TikTok, YouTube and Instagram in one feed, find the part you just saw, meet owners in your country and earn rewards for keeping the community clean.

**Live demo:** https://bhuvanesh2407.github.io/apex_hackathon/
Best on a phone. On a computer it opens in an iPhone Pro Max frame with an Instagram-style desktop layout.

> Hackathon prototype. Everything runs in the browser with no backend and no sign-in. Your profile, likes, saves and CREST points stay on your own device.

---

## Why

Porsche content is spread across TikTok, YouTube and Instagram, mixed in with unrelated videos. Parts knowledge sits in forums and DMs, and local meets are hard to find. APEX // ICONS brings all three together for one community:

1. **Watch:** a Porsche-only video feed from every platform.
2. **Find:** the OEM part number behind a build, plus who posted it and a local price.
3. **Meet:** owners, creators and events near you.

## Features

| Area | What it does |
|---|---|
| **Home feed** | Three tabs: **Following**, **For You** and **your country** (detected from the time zone, tap again to change). Full-screen framed videos that autoplay as you swipe. The caption stays transparent and blurs only when you expand it. |
| **Real platform stats** | Views, likes, comments and shares come from TikTok/YouTube (via Oriane), shown with the platform logo. APEX-native likes, saves and comments are counted separately. |
| **Comments** | Real platform comments load lazily when a video starts (max 10, then *View more on TikTok/YouTube*). There's also an APEX comments tab. |
| **Discover** | Search, category chips, a **Trending now** top 10 ranked by engagement, trending creators and a video grid. |
| **Porsche models** | An immersive, full-screen page for 9 model families (GT3/RS, Turbo, Carrera/Targa, air-cooled, 718, Taycan, 918/Carrera GT, Singer/RWB/RUF, Cayenne/Macan/Panamera). Each shows its videos, creators, views, engagement, **where its audience is** and owner count. **Watch** opens that model's feed. **Join circle** tunes For You towards it. |
| **Share a video** | Paste any TikTok, Instagram or YouTube link. A simulated Oriane frame check scores Porsche relevance, then publishes it straight to the feed (+20 CREST). |
| **Moderation** | **Flag** off-topic content. It disappears for you at once, and when a majority of reviewers agree it's removed for everyone (+15 CREST). The live **Sort Confidence** ring shows how clean the feed is. |
| **Part Market** | OEM part numbers linked to videos, each with the poster's profile and the price in your **local currency** (live exchange rates). **+ Tip** turns a scraped listing URL into a tagged part and auto-links it to `r/ApexIconsPorsche` (+25 CREST). |
| **Meets** | Porsche meets and events with *Near me*, RSVP and links to the videos they appear in. |
| **Profile & Garage Passport** | Optional local profile: car, city, social handles. APEX Member badge, Founding number, owner verification, ranks (Rookie → Icon) and Saved / Liked / Parts / Following / Posts tabs. A separate **Join** tab lists the perks. |
| **Creator tiers** | **Creator OTP** simulates matching a DM code (`911404`) from Instagram/TikTok: Enthusiast 1.0x → Creator 1.25x → Creator Enthusiast ★ 1.5x CREST. Badges void after 30 days of inactivity (there's a test button). |
| **Desktop** | Left menu, Porsche model "stories" row, the app in a true 440×956 pt iPhone Pro Max frame and a suggestions column. |

## 2-minute demo script

1. Open the live link on your phone and swipe the **For You** feed. Tap once for sound, double-tap to like.
2. Tap the platform stats chip on a video to compare **TikTok stats** with **APEX stats**. Open comments.
3. Switch to your **country** tab.
4. Tap the compass to open **Discover**, then **Porsche models → Explore all**. Swipe through the models, tap **Join circle**, then **Watch**.
5. Go to **Profile**, open the **Join** tab and create a profile.
6. Back on Home, tap the **link** icon, paste a real TikTok/YouTube/Instagram Porsche URL and watch it get verified and published.
7. Scroll to the **`Oriane 71% • Unverified`** clip, tap **Flag → Not Porsche content**, and watch it get removed and the **Sort** score rise.
8. **Parts → + Tip:** paste a parts URL with an OEM number and see the Reddit link and +25 CREST.
9. **Profile → Creator OTP:** enter `911404` to become a Creator, then try **Test 30-day void**.

## What's real and what's simulated

| Real | Simulated for the demo |
|---|---|
| 413 videos (409 Porsche + 4 deliberately off-topic test clips), with thumbnails, creators and platform stats fetched with [Oriane](https://oriane.xyz) | Oriane *frame verification* on submitted links (scored from title/caption keywords) |
| Real platform comments for the top trending videos | Reviewer votes for majority removal |
| Live exchange rates for local prices | Creator OTP DM matching and owner verification review |
| TikTok/YouTube embeds that play in the feed | Sample part posters, prices and some meets |

Stats are a snapshot from 12 Dec 2026 and are refreshed manually (on purpose, to save Oriane credits). Data covers 28 countries and about 724M total views.

## How it's built

- **Static web app:** `index.html`, `styles.css` and `app.js` (vanilla JavaScript, no build step). Tailwind CDN, Lucide icons, Sora and Inter fonts.
- **Data:** JSON files in `data/`, loaded at runtime.
- **State:** `localStorage` (key `apex_icons_v2`), with no server or accounts.
- **Video:** TikTok and YouTube iframe embeds, with fallbacks that link to the original post.
- **Design:** an APEX look (Porsche red/gold glass, grain texture, Sora headings) informed by references from [Mobbin](https://mobbin.com).
- **Content discovery:** the [Oriane](https://oriane.xyz) MCP for searching social videos, metrics and comments.
- **Hosting:** GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`). Every push to `main` redeploys.

```
.
├── index.html            # screens, navigation, desktop rail
├── styles.css            # APEX visual system, mobile + desktop layouts
├── app.js                # feed, discover, models, meets, parts, profile, rewards, moderation
├── data/
│   ├── videos.json       # Porsche videos + platform stats (from Oriane)
│   ├── comments/         # top platform comments per video
│   ├── marketData.json   # OEM parts
│   ├── members.json      # sample part posters
│   └── eventsData.json   # meets & events
├── docs/                 # hackathon pitch deck (PowerPoint)
└── .github/workflows/pages.yml
```

## Run it locally

```bash
git clone https://github.com/bhuvanesh2407/apex_hackathon.git
cd apex_hackathon
python3 -m http.server 8080
# open http://localhost:8080
```

Any static file server works. Opening `index.html` directly from disk won't load the JSON data.

## Roadmap

- Real accounts and sync across devices (phone, Google or Apple sign-in)
- Scheduled Oriane refresh of videos, stats and comments
- Real frame-level Porsche detection on submitted videos
- Messaging between members, and verified part sellers
- Arabic interface for the GCC launch

## Pitch deck

The hackathon presentation is in [`docs/APEX_ICONS_Pitch.pptx`](docs/APEX_ICONS_Pitch.pptx).
