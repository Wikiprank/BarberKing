-- ============================================================
--  BARBERKING - MIGRACIÓN 0003: CATÁLOGO REAL DE SERVICIOS
-- ============================================================
--  Aplicar una sola vez sobre la base existente:
--    wrangler d1 execute barberking-db --remote --file=d1/migrations/0003_services_catalogo.sql
--
--  Servicios reales: degradados clásicos y con tribales, cortes
--  clásicos, matizados, diseños y colorimetría. Se retiran los
--  servicios de barba con vapor, toalla caliente, aceites,
--  mascarillas y masajes.
-- ============================================================

DELETE FROM services WHERE id IN ('crown-fade', 'ritual-barba', 'experiencia-king', 'color-diseno');

INSERT INTO services (id, name, category, price, duration, image, badge, description, sort_order, is_active) VALUES
  ('degradado-clasico', 'Degradado Clásico', 'Degradado', 25, 45, 'images/service-fade.webp', 'Favorito', 'Degradado limpio y progresivo a máquina y navaja, adaptado a tu rostro y con un acabado natural que aguanta semanas.', 1, 1),
  ('degradado-tribales', 'Degradado con Tribales', 'Diseño', 35, 60, 'images/service-color.webp', 'Diseño', 'Degradado a navaja con líneas tribales y diseños a mano alzada, simetría milimétrica y contraste definido.', 2, 1),
  ('corte-clasico', 'Corte Clásico', 'Corte Clásico', 20, 30, 'images/barber-1.webp', 'Clásico', 'Corte con tijera y máquina de proporciones clásicas, línea limpia en cuello y patillas, y peinado prolijo para cualquier ocasión.', 3, 1),
  ('matizado-color', 'Matizado & Colorimetría', 'Color', 55, 90, 'images/barber-2.webp', 'Color', 'Colorimetría profesional con matizados, neutralización de subtonos y tonos a medida, con protección capilar para un acabado uniforme y brillante.', 4, 1)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name,
  category = excluded.category,
  price = excluded.price,
  duration = excluded.duration,
  image = excluded.image,
  badge = excluded.badge,
  description = excluded.description,
  sort_order = excluded.sort_order,
  is_active = 1;

UPDATE barbers SET specialties_json = '["Degradados","Tribales","Cortes Clásicos"]' WHERE id = 'mateo-vega';
UPDATE barbers SET specialties_json = '["Matizados","Colorimetría","Diseños"]' WHERE id = 'valeria-kruz';
