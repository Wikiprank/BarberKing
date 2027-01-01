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
  ('slot_interval_minutes', '45'),
  ('closed_days_json', '[1]'),
  ('backend_url', 'https://barberking.bqto.workers.dev'),
  ('reminder_appointment_enabled', '1'),
  ('reminder_lead_minutes', '0'),
  ('reminder_haircut_enabled', '1'),
  ('reminder_haircut_days', '28'),
  ('reminder_haircut_hour', '10'),
  ('timezone_offset_minutes', '-240'),
  ('commission_pct', '50');

INSERT OR IGNORE INTO services (id, name, category, price, duration, image, badge, description, sort_order) VALUES
  ('degradado-clasico', 'Degradado', 'Degradado', 7, 45, 'images/service-fade.webp', 'Favorito', 'Degradado limpio y progresivo a máquina y navaja, adaptado a tu rostro con un acabado definido que aguanta semanas.', 1),
  ('degradado-diseno', 'Degradado con Diseño', 'Degradado & Arte', 10, 60, 'images/service-vip.webp', 'Diseño', 'Degradado a máquina y navaja combinado con líneas geométricas, tribales o diseños a mano alzada con contraste marcado.', 2),
  ('corte-clasico', 'Corte Clásico', 'Corte', 7, 30, 'images/service-clasico.webp', 'Clásico', 'Corte con tijera y máquina de proporciones clásicas, contornos limpios en cuello y patillas, y peinado prolijo.', 3),
  ('platinados', 'Platinados', 'Platinado', 60, 90, 'images/service-color.webp', 'Exclusivo', 'Decoloración controlada con protector capilar y matiz silver o blanco platinado uniforme sin maltratar el cabello.', 4),
  ('colorimetria', 'Colorimetría', 'Color', 55, 90, 'images/barber-2.webp', 'Color', 'Coloración profesional, neutralización de subtonos y tonos a medida con acabado brillante y duradero.', 5),
  ('barba', 'Barba', 'Barba', 5, 30, 'images/service-beard.webp', 'Perfilado', 'Perfilado y rebaje de barba a máquina y navaja con simetría limpia en mejillas, bigote y contorno del cuello.', 6);

INSERT OR IGNORE INTO barbers (id, name, role, experience, rating, reviews, image, specialties_json, sort_order) VALUES
  ('mateo-vega', 'Josue Escobar', 'Master Barber & Director', '9 años de trayectoria', '4.9', 312, 'images/josue-escobar.webp', '["Degradados","Diseños","Corte Clásico","Barba"]', 1),
  ('valeria-kruz', 'Valeria Kruz', 'Color & Styling Specialist', '7 años de trayectoria', '5.0', 248, 'images/barber-2.webp', '["Platinados","Colorimetría","Diseños"]', 2),
  ('cualquiera', 'Primer Disponible', 'Asignación Inteligente', 'Sin tiempo de espera', '4.9', 560, 'images/hero-barbershop.webp', '["Cupo Inmediato","Todos los Servicios","Calidad King"]', 3);
