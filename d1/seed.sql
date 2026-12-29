-- ============================================================
--  BARBERKING — DATOS INICIALES (SEED) PARA CLOUDFLARE D1
-- ============================================================
--  Ejecutar con:
--    wrangler d1 execute barberking-db --remote --file=d1/seed.sql
--    wrangler d1 execute barberking-db --local  --file=d1/seed.sql

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('brand_name', 'BarberKing'),
  ('tagline', 'Alta Barbería Futurista & Precisión Real'),
  ('address', 'Urbanización La Carucieña, Av. 2, Sector 2, esquina Calle 7'),
  ('city', 'Barquisimeto'),
  ('map_lat', '10.033776'),
  ('map_lng', '-69.360216'),
  ('hours_label', 'Mar – Dom · 10:00 AM – 9:00 PM'),
  ('currency', '$'),
  ('currency_code', 'USD'),
  ('owner_name', 'Dueño BarberKing'),
  ('owner_whatsapp', '18095550199'),
  ('owner_email', 'dueno@barberking.com'),
  ('open_hour', '10'),
  ('close_hour', '21'),
  ('slot_interval_minutes', '30'),
  ('closed_days_json', '[1]'),
  ('backend_url', 'https://barberking.bqto.workers.dev'),
  ('reminder_appointment_enabled', '1'),
  ('reminder_lead_minutes', '0'),
  ('reminder_haircut_enabled', '1'),
  ('reminder_haircut_days', '21'),
  ('reminder_haircut_hour', '10'),
  ('timezone_offset_minutes', '-240');

INSERT OR IGNORE INTO services (id, name, category, price, duration, image, badge, description, sort_order) VALUES
  ('crown-fade', 'Crown Fade Signature', 'Corte', 25, 45, 'images/service-fade.webp', 'Favorito', 'Degradado milimétrico adaptado a tu fisonomía, perfilado con navaja de titanio, lavado refrescante y acabado mate.', 1),
  ('ritual-barba', 'Esculpido & Vapor Real', 'Barba', 20, 30, 'images/service-beard.webp', 'Ritual', 'Diseño simétrico de barba con toalla caliente aromática, vapor purificante, aceites botánicos y sellado con bálsamo.', 2),
  ('experiencia-king', 'Experiencia BarberKing', 'VIP Total', 48, 75, 'images/service-vip.webp', 'All-Inclusive', 'Corte Signature + Ritual de Barba + mascarilla negra, fototerapia calmante, masaje craneal y bebida de cortesía.', 3),
  ('color-diseno', 'Platinado & Diseño', 'Editorial', 55, 90, 'images/service-color.webp', 'Exclusivo', 'Coloración controlada con protector capilar, matiz silver contemporáneo y líneas geométricas de alta precisión.', 4);

INSERT OR IGNORE INTO barbers (id, name, role, experience, rating, reviews, image, specialties_json, sort_order) VALUES
  ('mateo-vega', 'Mateo Vega', 'Master Barber & Director', '9 años de trayectoria', '4.9', 312, 'images/barber-1.webp', '["Skin Fade","Diseño Geométrico","Visagismo"]', 1),
  ('valeria-kruz', 'Valeria Kruz', 'Color & Styling Specialist', '7 años de trayectoria', '5.0', 248, 'images/barber-2.webp', '["Platinado","Tijera Editorial","Ritual Barba"]', 2),
  ('cualquiera', 'Primer Disponible', 'Asignación Inteligente', 'Sin tiempo de espera', '4.9', 560, 'images/hero-barbershop.webp', '["Cupo Inmediato","Todos los Servicios","Calidad King"]', 3);
