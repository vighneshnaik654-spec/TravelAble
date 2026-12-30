import "dotenv/config";
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { GoogleGenAI } from "@google/genai";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as data from "./data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production";
const SECRET = process.env.JWT_SECRET || "dev-only-change-me";
if (isProd && SECRET === "dev-only-change-me") {
  throw new Error("JWT_SECRET must be set to a strong secret in production");
}
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/travelable";
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || "").trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || "").trim();
const razorpay = RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET
  ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET })
  : null;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-helium").trim();
const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const gemini = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY, httpOptions: { timeout: 12000 } }) : null;

const app = express();
app.set("trust proxy", 1);

const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([
  ...configuredOrigins,
  ...(!isProd ? ["http://localhost:5173", "http://localhost:5174"] : [])
]);

app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.has(origin)) return cb(null, true);
    return cb(null, false);
  }
}));
app.use(express.json());

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  pass: { type: String, required: true },
  prefs: { type: [String], default: [] }
}, { timestamps: true });

const bookingSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  uid: { type: String, required: true },
  kind: String,
  itemId: String,
  name: String,
  city: String,
  from: String,
  to: String,
  guests: Number,
  guestName: String,
  notes: String,
  total: Number,
  currency: { type: String, default: "INR" },
  status: { type: String, default: "Mock booking (not real)" },
  paymentStatus: { type: String, enum: ["unpaid", "pending", "paid", "failed", "refunded"], default: "unpaid" },
  paymentProvider: { type: String, default: "mock" },
  razorpayOrderId: String,
  razorpayPaymentId: String,
  refundId: String,
  paidAt: Date
}, { timestamps: true });

const catalogSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  collection: { type: String, index: true },
  geo: {
    type: { type: String, enum: ["Point"] },
    coordinates: { type: [Number] }
  }
}, { strict: false });

catalogSchema.index({ collection: 1, category: 1 });
catalogSchema.index({ collection: 1, city: 1 });
catalogSchema.index({ collection: 1, state: 1 });
catalogSchema.index({ geo: "2dsphere" }, { sparse: true });

const hotelReviewSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  hotelName: { type: String, required: true },
  hotelAddress: String,
  country: String,
  reviewTitle: String,
  positiveReview: String,
  negativeReview: String,
  stayedAt: String,
  reviewedAt: String,
  tags: String,
  language: String,
  source: { type: String, required: true },
  license: { type: String, required: true }
}, { versionKey: false });

hotelReviewSchema.index({ country: 1, hotelName: 1 });

const nearbyCacheSchema = new mongoose.Schema({
  destinationId: { type: String, required: true },
  radiusKm: { type: Number, required: true },
  hotels: { type: [mongoose.Schema.Types.Mixed], default: [] },
  restaurants: { type: [mongoose.Schema.Types.Mixed], default: [] },
  overpassOk: { type: Boolean, default: false },
  fetchedAt: { type: Date, default: Date.now }
}, { versionKey: false });

nearbyCacheSchema.index({ destinationId: 1, radiusKm: 1 }, { unique: true });

const User = mongoose.model("User", userSchema);
const Booking = mongoose.model("Booking", bookingSchema);
const Catalog = mongoose.model("Catalog", catalogSchema);
const HotelReview = mongoose.model("HotelReview", hotelReviewSchema);
const NearbyCache = mongoose.model("NearbyCache", nearbyCacheSchema);

const hash = (p, s = crypto.randomBytes(8).toString("hex")) => s + ":" + crypto.scryptSync(p, s, 32).toString("hex");
const sign = (u) => ({ token: jwt.sign({ id: u.id }, SECRET, { expiresIn: "7d" }), user: { id: u.id, name: u.name, email: u.email, prefs: u.prefs } });
const auth = (req, res, next) => { try { req.uid = jwt.verify((req.headers.authorization || "").slice(7), SECRET).id; next(); } catch { res.status(401).json({ error: "Please log in" }); } };
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const distanceKm = (a, b) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latDelta = radians(b.latitude - a.latitude);
  const lonDelta = radians(b.longitude - a.longitude);
  const haversine = Math.sin(latDelta / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lonDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
};

function toGeoDoc(collection, item) {
  const lat = Number(item.location?.latitude);
  const lon = Number(item.location?.longitude);
  const doc = { collection, ...item };
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    doc.geo = { type: "Point", coordinates: [lon, lat] };
  }
  return doc;
}

function stripInternal({ _id, collection, __v, geo, ...rest }) {
  return rest;
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

function mapOsmAccessibility(tags = {}) {
  const accessibility = {};
  if (tags.wheelchair === "yes") accessibility.wheelchair = true;
  if (tags["toilets:wheelchair"] === "yes") accessibility.accessibleToilet = true;
  if (tags.ramp === "yes") accessibility.ramps = true;
  if (tags.elevator === "yes") accessibility.elevator = true;
  return accessibility;
}

function formatOsmAddress(tags = {}) {
  return [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:city"] || tags["addr:town"]]
    .filter(Boolean)
    .join(", ");
}

async function fetchOverpassSingle(endpoint, query, latitude, longitude, radiusKm, cityFallback, stateFallback) {
  const response = await fetch(endpoint, {
    method: "POST",
    body: "data=" + encodeURIComponent(query),
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "Accept": "application/json",
      "User-Agent": "TravelAbleApp/1.0"
    },
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = await response.json();
  const hotels = [];
  const restaurants = [];

  for (const el of json.elements || []) {
    const tags = el.tags || {};
    const name = (tags.name || "").trim();
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    const dist = Number(distanceKm({ latitude, longitude }, { latitude: lat, longitude: lon }).toFixed(2));
    if (dist > radiusKm) continue;

    const address = formatOsmAddress(tags);
    const accessibility = mapOsmAccessibility(tags);
    const osmUrl = `https://www.openstreetmap.org/${el.type}/${el.id}`;
    const base = {
      id: `osm-${el.type}-${el.id}`,
      name,
      city: tags["addr:city"] || tags["addr:town"] || cityFallback,
      state: tags["addr:state"] || stateFallback,
      address,
      location: { latitude: Number(lat.toFixed(5)), longitude: Number(lon.toFixed(5)) },
      distanceKm: Number(dist.toFixed(1)),
      accessibility,
      accessibilityUnverified: Object.keys(accessibility).length === 0,
      phone: tags.phone || tags["contact:phone"] || "",
      website: tags.website || tags["contact:website"] || "",
      osmUrl,
      source: "OpenStreetMap (ODbL)"
    };

    if (tags.tourism) {
      hotels.push({
        ...base,
        kind: "hotel",
        category: tags.tourism.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        description: address
          ? `${tags.tourism.replace(/_/g, " ")} at ${address} (OpenStreetMap).`
          : `${tags.tourism.replace(/_/g, " ")} listed on OpenStreetMap.`
      });
    } else if (tags.amenity) {
      const cuisine = tags.cuisine ? tags.cuisine.replace(/;/g, ", ").replace(/_/g, " ") : "";
      restaurants.push({
        ...base,
        kind: "restaurant",
        category: tags.amenity.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        cuisine,
        description: [cuisine && `Cuisine: ${cuisine}`, address].filter(Boolean).join(" · ") || "Restaurant listed on OpenStreetMap."
      });
    }
  }

  hotels.sort((a, b) => a.distanceKm - b.distanceKm);
  restaurants.sort((a, b) => a.distanceKm - b.distanceKm);
  return { ok: true, hotels: hotels.slice(0, 20), restaurants: restaurants.slice(0, 20) };
}

async function fetchPhotonNearby(latitude, longitude, radiusKm, cityFallback = "", stateFallback = "") {
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(0.2, Math.cos((latitude * Math.PI) / 180)));
  const bbox = [longitude - dLon, latitude - dLat, longitude + dLon, latitude + dLat].join(",");
  const seen = new Set();
  const hotels = [];
  const restaurants = [];

  const specs = [
    ["amenity:restaurant", "restaurant", "a"],
    ["amenity:restaurant", "restaurant", "s"],
    ["amenity:restaurant", "restaurant", "hotel"],
    ["amenity:cafe", "restaurant", "a"],
    ["tourism:hotel", "hotel", "a"],
    ["tourism:hotel", "hotel", "hotel"]
  ];

  const responses = await Promise.allSettled(
    specs.map(async ([tag, kind, q]) => {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&osm_tag=${encodeURIComponent(tag)}&lat=${latitude}&lon=${longitude}&bbox=${bbox}&limit=20`;
      const r = await fetch(url, { headers: { "User-Agent": "TravelAbleApp/1.0" }, signal: AbortSignal.timeout(5000) });
      if (!r.ok) return { kind, features: [] };
      const ct = r.headers.get("content-type") || "";
      if (!ct.includes("json")) return { kind, features: [] };
      const j = await r.json();
      return { kind, features: j.features || [] };
    })
  );

  let anyFulfilled = false;
  for (const res of responses) {
    if (res.status !== "fulfilled") continue;
    anyFulfilled = true;
    const { kind, features } = res.value;
    for (const f of features) {
      const p = f.properties || {};
      const coords = f.geometry?.coordinates;
      const name = (p.name || "").trim();
      if (!name || !Array.isArray(coords) || coords.length < 2) continue;
      const [lon, lat] = coords;
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const dist = distanceKm({ latitude, longitude }, { latitude: lat, longitude: lon });
      if (dist > radiusKm) continue;

      const osmType = p.osm_type === "W" ? "way" : p.osm_type === "R" ? "relation" : "node";
      const id = `osm-${osmType}-${p.osm_id}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const address = [p.housenumber, p.street, p.district, p.city].filter(Boolean).join(", ");
      const item = {
        id,
        kind,
        name,
        city: p.city || p.county || cityFallback,
        state: p.state || stateFallback,
        address,
        category: (p.osm_value || kind).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        description: address ? `${address} (OpenStreetMap)` : "Listed on OpenStreetMap.",
        location: { latitude: Number(lat.toFixed(5)), longitude: Number(lon.toFixed(5)) },
        distanceKm: Number(dist.toFixed(1)),
        accessibility: {},
        accessibilityUnverified: true,
        osmUrl: p.osm_id ? `https://www.openstreetmap.org/${osmType}/${p.osm_id}` : "",
        source: "OpenStreetMap / Photon (ODbL)"
      };
      if (kind === "hotel") hotels.push(item);
      else restaurants.push(item);
    }
  }

  hotels.sort((a, b) => a.distanceKm - b.distanceKm);
  restaurants.sort((a, b) => a.distanceKm - b.distanceKm);
  return { ok: anyFulfilled, hotels: hotels.slice(0, 20), restaurants: restaurants.slice(0, 20) };
}

async function fetchOverpassNearby(latitude, longitude, radiusKm, cityFallback = "", stateFallback = "") {
  const radiusMeters = Math.round(radiusKm * 1000);
  const query = `[out:json][timeout:10];
(
  node["tourism"~"^(hotel|guest_house|hostel|resort|motel|apartment)$"]["name"](around:${radiusMeters},${latitude},${longitude});
  way["tourism"~"^(hotel|guest_house|hostel|resort|motel|apartment)$"]["name"](around:${radiusMeters},${latitude},${longitude});
  node["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](around:${radiusMeters},${latitude},${longitude});
  way["amenity"~"^(restaurant|cafe|fast_food|food_court)$"]["name"](around:${radiusMeters},${latitude},${longitude});
);
out center 80;`;

  try {
    return await Promise.any(
      OVERPASS_ENDPOINTS.map((endpoint) =>
        fetchOverpassSingle(endpoint, query, latitude, longitude, radiusKm, cityFallback, stateFallback)
      )
    );
  } catch {
    return fetchPhotonNearby(latitude, longitude, radiusKm, cityFallback, stateFallback);
  }
}

function mergeNearbyHotels(localHotels, osmHotels) {
  const merged = [...localHotels];
  for (const osm of osmHotels) {
    const osmNorm = osm.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const dup = merged.some((existing) => {
      const exNorm = existing.name.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (exNorm !== osmNorm && !exNorm.includes(osmNorm) && !osmNorm.includes(exNorm)) return false;
      return existing.location && osm.location && distanceKm(existing.location, osm.location) < 0.3;
    });
    if (!dup) merged.push(osm);
  }
  return merged.sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 15);
}

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: "Name, email and a 6+ character password are required" });
    if (await User.findOne({ email: email.toLowerCase().trim() })) return res.status(409).json({ error: "Email already registered" });
    const u = await User.create({ name, email, pass: hash(password), prefs: req.body.prefs || [] });
    res.json(sign({ id: u._id.toString(), name: u.name, email: u.email, prefs: u.prefs }));
  } catch (error) { next(error); }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const u = await User.findOne({ email: (req.body.email || "").toLowerCase().trim() });
    if (!u || hash(req.body.password || "", u.pass.split(":")[0]) !== u.pass) return res.status(401).json({ error: "Wrong email or password" });
    res.json(sign({ id: u._id.toString(), name: u.name, email: u.email, prefs: u.prefs }));
  } catch (error) { next(error); }
});

app.put("/api/me/prefs", auth, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.uid, { prefs: req.body.prefs || [] });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

for (const name of ["destinations", "hotels", "vehicles", "guides", "transport"]) {
  app.get(`/api/${name}/filters`, async (req, res, next) => {
    try {
      const field = String(req.query.field || "category").trim();
      if (!["category", "city", "state", "region"].includes(field)) {
        return res.status(400).json({ error: "Invalid filter field" });
      }
      const values = await Catalog.distinct(field, { collection: name });
      res.json(values.filter(Boolean).sort((a, b) => String(a).localeCompare(String(b))));
    } catch (error) { next(error); }
  });

  app.get(`/api/${name}`, async (req, res, next) => {
    try {
      const { search = "", limit, skip, paginated, ...filters } = req.query;
      const query = { collection: name };

      const q = String(search).trim();
      if (q) {
        const rx = new RegExp(escapeRegex(q), "i");
        query.$or = [
          { name: rx },
          { city: rx },
          { state: rx },
          { region: rx },
          { category: rx },
          { description: rx }
        ];
      }

      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && String(value).trim() !== "") {
          query[key] = String(value);
        }
      }

      if (paginated === "1" || limit !== undefined) {
        const pageSize = Math.min(Math.max(Number.parseInt(limit ?? "24", 10) || 24, 1), 100);
        const offset = Math.max(Number.parseInt(skip ?? "0", 10) || 0, 0);
        const [docs, total] = await Promise.all([
          Catalog.find(query).sort({ demo: -1, name: 1 }).skip(offset).limit(pageSize).lean(),
          Catalog.countDocuments(query)
        ]);
        return res.json({
          items: docs.map(stripInternal),
          total,
          limit: pageSize,
          skip: offset
        });
      }

      const maxDefault = ["destinations", "hotels"].includes(name) ? 500 : 1000;
      const docs = await Catalog.find(query).sort({ demo: -1, _id: 1 }).limit(maxDefault).lean();
      res.json(docs.map(stripInternal));
    } catch (error) { next(error); }
  });

  app.get(`/api/${name}/:id`, async (req, res, next) => {
    try {
      const item = await Catalog.findOne({ collection: name, id: req.params.id }).lean();
      if (!item) return res.status(404).json({ error: "Not found" });
      res.json(stripInternal(item));
    } catch (error) { next(error); }
  });
}

async function handleNearbyRecommendations(req, res, next) {
  try {
    const destination = await Catalog.findOne({ collection: "destinations", id: req.params.id }).lean();
    if (!destination) return res.status(404).json({ error: "Destination not found" });

    const latitude = Number(destination.location?.latitude);
    const longitude = Number(destination.location?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return res.status(422).json({ error: "This destination has no coordinates for nearby search" });
    }

    const radiusKm = req.query.radiusKm === undefined ? 5 : Number(req.query.radiusKm);
    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 100) {
      return res.status(400).json({ error: "Radius must be greater than 0 and no more than 100 km" });
    }

    // 1. Local MongoDB geospatial search on seeded hotels (demo + GeoNames 4,572 Indian hotels)
    const geoDocs = await Catalog.find({
      collection: "hotels",
      geo: {
        $nearSphere: {
          $geometry: { type: "Point", coordinates: [longitude, latitude] },
          $maxDistance: radiusKm * 1000
        }
      }
    }).limit(25).lean();

    const localHotels = geoDocs.map((hotel) => {
      const dist = distanceKm(
        { latitude, longitude },
        { latitude: Number(hotel.location.latitude), longitude: Number(hotel.location.longitude) }
      );
      return {
        ...stripInternal(hotel),
        distanceKm: Number(dist.toFixed(1))
      };
    });

    // 2. Check MongoDB cache for OpenStreetMap Overpass hotels & restaurants
    const now = Date.now();
    const cached = await NearbyCache.findOne({ destinationId: destination.id, radiusKm }).lean();
    const cacheFresh = cached && (
      (cached.overpassOk && now - new Date(cached.fetchedAt).getTime() < 30 * 24 * 60 * 60 * 1000) ||
      (!cached.overpassOk && now - new Date(cached.fetchedAt).getTime() < 5 * 60 * 1000)
    );

    let osmHotels = cached?.hotels || [];
    let restaurants = cached?.restaurants || [];
    let overpassStatus = cached?.overpassOk ? "cached" : "unavailable";

    if (!cacheFresh) {
      const live = await fetchOverpassNearby(latitude, longitude, radiusKm, destination.city || "", destination.state || "");
      if (live.ok) {
        osmHotels = live.hotels;
        restaurants = live.restaurants;
        overpassStatus = "live";
      } else {
        overpassStatus = "unavailable";
      }
      await NearbyCache.updateOne(
        { destinationId: destination.id, radiusKm },
        {
          $set: {
            destinationId: destination.id,
            radiusKm,
            hotels: osmHotels,
            restaurants,
            overpassOk: live.ok,
            fetchedAt: new Date()
          }
        },
        { upsert: true }
      );
    }

    const hotels = mergeNearbyHotels(localHotels, osmHotels);

    res.json({
      destination: { id: destination.id, name: destination.name },
      radiusKm,
      distanceType: "straight-line",
      sources: {
        overpassStatus,
        localHotelsCount: localHotels.length,
        osmHotelsCount: osmHotels.length,
        restaurantsCount: restaurants.length
      },
      hotels,
      restaurants: restaurants.slice(0, 15)
    });
  } catch (error) { next(error); }
}

app.get("/api/destinations/:id/nearby-hotels", handleNearbyRecommendations);
app.get("/api/destinations/:id/nearby-recommendations", handleNearbyRecommendations);

app.get("/api/hotel-reviews", async (req, res, next) => {
  try {
    const search = String(req.query.search || "").trim();
    const limit = Number(req.query.limit || 20);
    const skip = Number(req.query.skip || 0);
    if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(skip) || skip < 0) {
      return res.status(400).json({ error: "Limit must be positive and skip must be non-negative integers" });
    }

    const query = search
      ? { $or: ["hotelName", "hotelAddress", "country", "reviewTitle", "positiveReview", "negativeReview"].map((field) => ({ [field]: { $regex: escapeRegex(search), $options: "i" } })) }
      : {};
    const pageSize = Math.min(limit, 100);
    const [items, total] = await Promise.all([
      HotelReview.find(query).sort({ id: 1 }).skip(skip).limit(pageSize).lean(),
      HotelReview.countDocuments(query)
    ]);
    res.json({ items, total, limit: pageSize, skip });
  } catch (error) { next(error); }
});

app.get("/api/hotel-reviews/:id", async (req, res, next) => {
  try {
    const review = await HotelReview.findOne({ id: req.params.id }).lean();
    if (!review) return res.status(404).json({ error: "Not found" });
    res.json(review);
  } catch (error) { next(error); }
});

const BOOKABLE_COLLECTIONS = { hotel: "hotels", vehicle: "vehicles", guide: "guides" };

async function calculateBookingQuote(kind, itemId, from, to) {
  const collection = BOOKABLE_COLLECTIONS[kind];
  if (!collection) return { error: "Invalid booking type", status: 400 };
  if (!from) return { error: "Please choose a start date", status: 400 };
  const item = await Catalog.findOne({ collection, id: itemId }).lean();
  if (!item) return { error: "Listing not found", status: 404 };
  const unitPrice = Number(item.price);
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    return { error: "This listing does not have online pricing enabled", status: 400 };
  }
  const startMs = Date.parse(from);
  const endMs = to ? Date.parse(to) : startMs;
  if (!Number.isFinite(startMs) || (to && !Number.isFinite(endMs))) {
    return { error: "Invalid travel dates", status: 400 };
  }
  const days = Math.min(90, Math.max(1, Math.round((endMs - startMs) / 864e5) || 1));
  const sub = unitPrice * days;
  const tax = kind === "hotel" ? Math.round(sub * 0.12) : 0;
  const total = sub + tax;
  return { item, days, sub, tax, total };
}

app.get("/api/payments/config", (req, res) => {
  res.json({
    enabled: Boolean(razorpay),
    keyId: RAZORPAY_KEY_ID || null,
    mode: RAZORPAY_KEY_ID.startsWith("rzp_live_") ? "live" : "test",
    currency: "INR"
  });
});

app.post("/api/payments/create-order", auth, async (req, res, next) => {
  try {
    if (!razorpay) {
      return res.status(503).json({
        error: "Razorpay keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env."
      });
    }
    const { kind, itemId, from, to, guests = 1, guestName = "", notes = "" } = req.body;
    const quote = await calculateBookingQuote(kind, itemId, from, to);
    if (quote.error) return res.status(quote.status).json({ error: quote.error });

    const bookingId = "TA-" + crypto.randomBytes(3).toString("hex").toUpperCase();
    const order = await razorpay.orders.create({
      amount: Math.round(quote.total * 100),
      currency: "INR",
      receipt: bookingId,
      notes: { bookingId, kind, itemId, uid: req.uid }
    });

    const booking = await Booking.create({
      id: bookingId,
      uid: req.uid,
      kind,
      itemId,
      name: quote.item.name,
      city: quote.item.city || "",
      from,
      to,
      guests: Math.max(1, Number(guests) || 1),
      guestName,
      notes,
      total: quote.total,
      currency: "INR",
      status: "Payment pending",
      paymentStatus: "pending",
      paymentProvider: "razorpay",
      razorpayOrderId: order.id
    });

    res.json({
      bookingId: booking.id,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: RAZORPAY_KEY_ID,
      total: quote.total,
      itemName: quote.item.name
    });
  } catch (error) { next(error); }
});

app.post("/api/payments/verify", auth, async (req, res, next) => {
  try {
    if (!razorpay) return res.status(503).json({ error: "Razorpay is not configured on the server" });
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!bookingId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Missing Razorpay payment verification fields" });
    }

    const booking = await Booking.findOne({ id: bookingId, uid: req.uid, razorpayOrderId: razorpay_order_id });
    if (!booking) return res.status(404).json({ error: "Booking order not found" });

    const expected = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!valid) {
      booking.paymentStatus = "failed";
      booking.status = "Payment verification failed";
      await booking.save();
      return res.status(400).json({ error: "Payment signature verification failed" });
    }

    booking.paymentStatus = "paid";
    booking.status = "Confirmed (Paid)";
    booking.razorpayPaymentId = razorpay_payment_id;
    booking.paidAt = new Date();
    await booking.save();

    res.json({ ok: true, booking: booking.toObject() });
  } catch (error) { next(error); }
});

app.post("/api/bookings", auth, async (req, res, next) => {
  try {
    const { kind, itemId, name, city, from, to, guests, guestName, notes, total } = req.body;
    if (!kind || !itemId || !from) return res.status(400).json({ error: "Please choose a start date" });
    const booking = await Booking.create({
      id: "TA-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
      uid: req.uid,
      kind,
      itemId,
      name,
      city,
      from,
      to,
      guests,
      guestName,
      notes,
      total,
      paymentStatus: "unpaid",
      paymentProvider: "mock"
    });
    res.json(booking.toObject());
  } catch (error) { next(error); }
});

app.get("/api/bookings", auth, async (req, res, next) => {
  try { res.json(await Booking.find({ uid: req.uid }).sort({ createdAt: -1 }).lean()); } catch (error) { next(error); }
});

app.delete("/api/bookings/:id", auth, async (req, res, next) => {
  try {
    const booking = await Booking.findOne({ id: req.params.id, uid: req.uid });
    if (!booking) return res.status(404).json({ error: "Not found" });

    if (booking.paymentStatus === "paid" && booking.razorpayPaymentId && razorpay) {
      try {
        const refund = await razorpay.payments.refund(booking.razorpayPaymentId);
        booking.paymentStatus = "refunded";
        booking.refundId = refund.id;
        booking.status = "Cancelled & Refunded";
      } catch (refundErr) {
        console.error("Razorpay refund error:", refundErr.message);
        booking.status = "Cancelled (refund pending)";
      }
    } else {
      booking.status = "Cancelled";
    }

    await booking.save();
    res.json(booking.toObject());
  } catch (error) { next(error); }
});

app.get("/api/ai/config", (req, res) => {
  res.json({
    enabled: Boolean(gemini),
    model: GEMINI_MODEL
  });
});

app.post("/api/ai/chat", async (req, res, next) => {
  try {
    if (!gemini) {
      return res.status(503).json({
        error: "Gemini API key is not configured yet. Add GEMINI_API_KEY to server/.env and restart the server."
      });
    }
    const message = String(req.body?.message || "").trim();
    if (!message) return res.status(400).json({ error: "Please enter a travel question" });
    if (message.length > 2000) return res.status(400).json({ error: "Message is too long (max 2000 characters)" });

    const previousInteractionId = req.body?.previousInteractionId ? String(req.body.previousInteractionId) : undefined;
    const prefs = Array.isArray(req.body?.prefs) ? req.body.prefs.map(String).slice(0, 12) : [];

    // Ground replies with matching destinations from MongoDB
    const words = message
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !["plan", "trip", "days", "with", "best", "near", "india", "place", "places", "hotel", "hotels", "restaurant", "restaurants", "accessible", "wheelchair", "friendly", "travel", "visit", "want", "show", "give", "some", "good", "from", "that", "this", "what", "where"].includes(w.toLowerCase()))
      .slice(0, 4);

    let suggestions = [];
    if (words.length > 0) {
      const rx = new RegExp(words.map(escapeRegex).join("|"), "i");
      const found = await Catalog.find({
        collection: "destinations",
        $or: [{ name: rx }, { city: rx }, { state: rx }, { category: rx }]
      }).sort({ demo: -1, name: 1 }).limit(6).lean();
      suggestions = found.map(stripInternal);
    }

    const systemInstruction = [
      "You are TravelAble AI, an inclusive and accessible India travel planner.",
      "Help travellers plan realistic itineraries across India, suggest accessibility considerations (ramps, step-free routes, rest breaks, transport tips), and recommend nearby stays and dining.",
      "Be honest when accessibility details are unverified and advise confirming directly with venues.",
      "Keep responses structured, practical, concise, and easy to scan with short bullet points."
    ].join(" ");

    const contextLines = [];
    if (prefs.length > 0) {
      contextLines.push(`User accessibility preferences: ${prefs.join(", ")}.`);
    }
    if (suggestions.length > 0) {
      contextLines.push(
        "Matching places in TravelAble's India database:\n" +
        suggestions.map((d) => `- ${d.name} (${d.city}${d.state ? `, ${d.state}` : ""}, ${d.category || "Destination"})`).join("\n")
      );
    }

    const promptInput = contextLines.length > 0
      ? `${contextLines.join("\n\n")}\n\nUser request: ${message}`
      : message;

    const requestedModel = req.body?.model ? String(req.body.model) : GEMINI_MODEL;
    let usedModel = requestedModel;
    let interaction;
    try {
      const call = gemini.interactions.create({
        model: usedModel,
        system_instruction: systemInstruction,
        input: promptInput,
        ...(previousInteractionId && { previous_interaction_id: previousInteractionId })
      });
      interaction = usedModel === GEMINI_FALLBACK_MODEL
        ? await call
        : await Promise.race([
            call,
            new Promise((_, reject) => setTimeout(() => reject(new Error("Primary model timeout")), 8000))
          ]);
    } catch (primaryErr) {
      if (usedModel !== GEMINI_FALLBACK_MODEL) {
        usedModel = GEMINI_FALLBACK_MODEL;
        interaction = await gemini.interactions.create({
          model: usedModel,
          system_instruction: systemInstruction,
          input: promptInput
        });
      } else {
        throw primaryErr;
      }
    }

    res.json({
      reply: interaction.output_text || "I could not generate a response right now. Please try rephrasing your question.",
      interactionId: interaction.id,
      model: usedModel,
      suggestions
    });
  } catch (error) {
    console.error("Gemini AI error:", error?.message || error);
    res.status(502).json({ error: error?.message || "Gemini AI request failed" });
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    uptimeSeconds: Math.round(process.uptime())
  });
});

const distDir = path.resolve(__dirname, "../travelable/dist");
if (process.env.SERVE_STATIC !== "false" && existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use("/api/*", (req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: "Database operation failed" });
});

async function bulkUpsertCatalog(collectionName, items) {
  for (let offset = 0; offset < items.length; offset += 1000) {
    const batch = items.slice(offset, offset + 1000);
    await Catalog.bulkWrite(
      batch.map((item) => {
        const doc = toGeoDoc(collectionName, item);
        return {
          updateOne: {
            filter: { id: doc.id },
            update: { $set: doc },
            upsert: true
          }
        };
      }),
      { ordered: false }
    );
  }
}

async function start() {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB");

  await Promise.all([Catalog.init(), HotelReview.init(), NearbyCache.init()]);

  // Upsert curated demo data from data.js (including geo field for 2dsphere queries)
  for (const name of ["destinations", "hotels", "vehicles", "guides", "transport"]) {
    await bulkUpsertCatalog(name, data[name]);
  }

  // Import 10,000 Indian tourist places if not already present (or if missing geo)
  const indiaDestinations = JSON.parse(await readFile(new URL("./data/india-destinations.json", import.meta.url), "utf8"));
  const existingDestCount = await Catalog.countDocuments({ collection: "destinations", geo: { $exists: true } });
  if (existingDestCount < indiaDestinations.length) {
    await bulkUpsertCatalog("destinations", indiaDestinations);
    console.log(`Seeded ${indiaDestinations.length} India destinations`);
  }

  // Import 4,572 Indian hotels from GeoNames if not already present
  const indiaHotels = JSON.parse(await readFile(new URL("./data/india-hotels.json", import.meta.url), "utf8"));
  const existingHotelsCount = await Catalog.countDocuments({ collection: "hotels", geo: { $exists: true } });
  if (existingHotelsCount < indiaHotels.length) {
    await bulkUpsertCatalog("hotels", indiaHotels);
    console.log(`Seeded ${indiaHotels.length} India hotels`);
  }

  const hotelReviews = JSON.parse(await readFile(new URL("./data/hotel-reviews.json", import.meta.url), "utf8"));
  const existingReviewsCount = await HotelReview.countDocuments();
  if (existingReviewsCount < hotelReviews.length) {
    for (let offset = 0; offset < hotelReviews.length; offset += 500) {
      const batch = hotelReviews.slice(offset, offset + 500);
      await HotelReview.bulkWrite(batch.map((review) => ({
        updateOne: { filter: { id: review.id }, update: { $set: review }, upsert: true }
      })), { ordered: false });
    }
    console.log(`Seeded ${hotelReviews.length} hotel reviews`);
  }

  const port = Number(process.env.PORT) || 5000;
  const server = app.listen(port, () => console.log(`TravelAble API listening on port ${port}`));

  const shutdown = async () => {
    server.close(async () => {
      await mongoose.disconnect().catch(() => { });
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((error) => {
  console.error("MongoDB connection failed:", error.message);
  process.exit(1);
});
