# TravelAble

## Local development

1. Install and start MongoDB locally, or provide a MongoDB Atlas connection string.
2. Copy `.env.example` to `server/.env` and set `MONGO_URI` (and optionally `JWT_SECRET`).
3. Install dependencies and run both servers:

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

In a second terminal:

```powershell
cd travelable
npm.cmd install
npm.cmd run dev
```

When the backend starts, it automatically creates MongoDB collections and `2dsphere` geospatial indexes, and seeds:
- Curated demo listings from `server/data.js`
- 10,000 Indian tourist places from `server/data/india-destinations.json`
- 4,572 Indian hotels from `server/data/india-hotels.json`
- 4,367 hotel reviews from `server/data/hotel-reviews.json`

## Production deployment

TravelAble supports **single-service deployment** (Node/Express serves both `/api/*` and the built React app from `travelable/dist`) as well as **split frontend/backend deployment**.

### Option A: Render / Railway / VPS (single service)

A `render.yaml` Blueprint and root `package.json` are included.

- **Build command:** `npm run install:all && npm run build`
- **Start command:** `npm start`
- **Health check path:** `/api/health`
- Create a MongoDB database (for example, MongoDB Atlas), then set these environment variables in the hosting dashboard. Do not commit or upload your local `.env` file:
  - `NODE_ENV=production`
  - `MONGO_URI=<your MongoDB Atlas connection string>`
  - `JWT_SECRET=<long random secret>`
- `CLIENT_URL` is not needed when the frontend is served by this same service. For a separately hosted frontend, set it to the frontend origin (comma-separated for multiple origins).

### Option B: Docker

A `Dockerfile` and `.dockerignore` are included in the project root:

```bash
docker build -t travelable .
docker run -p 5000:5000 -e NODE_ENV=production -e MONGO_URI="<atlas-uri>" -e JWT_SECRET="<secret>" travelable
```

### Option C: Split deployment (Vercel/Netlify frontend + Render/Railway backend)

1. Deploy `server/` with `MONGO_URI`, `JWT_SECRET`, `NODE_ENV=production`, and `CLIENT_URL=https://your-frontend-domain`.
2. Deploy `travelable/` (`npm run build`, output directory `dist`) with `VITE_API_URL=https://your-backend-domain/api`.

## Data attribution

- **Indian destinations & hotels:** [GeoNames](https://download.geonames.org/export/dump/) (CC BY 4.0) and [Wikidata](https://www.wikidata.org/) (CC0). See [server/data/INDIA_DESTINATIONS_ATTRIBUTION.md](./server/data/INDIA_DESTINATIONS_ATTRIBUTION.md).
- **Nearby hotels & restaurants (within 5 km):** [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL) via Overpass API / Photon, cached in MongoDB.
- **Hotel reviews:** 4,367-record sample from [Crawl Feeds' Booking.com Hotel Reviews Dataset](https://huggingface.co/datasets/crawlfeeds/Booking-Hotel-Reviews-Dataset) ([CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), noncommercial use only). See [server/data/HOTEL_REVIEWS_ATTRIBUTION.md](./server/data/HOTEL_REVIEWS_ATTRIBUTION.md).
