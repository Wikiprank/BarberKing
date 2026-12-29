-- ============================================================
--  BARBERKING - MIGRACIÓN 0004: CATÁLOGO DE 6 SERVICIOS REALES
-- ============================================================
--  Servicios: Degradados, Corte Clásico, Platinados,
--             Colorimetría, Diseños y Barba.
-- ============================================================

DELETE FROM services WHERE id IN ('crown-fade', 'ritual-barba', 'experiencia-king', 'color-diseno', 'degradado-tribales', 'matizado-color');

INSERT INTO services (id, name, category, price, duration, image, badge, description, sort_order, is_active) VALUES
  ('degradado-clasico', 'Degradados', 'Degradado', 25, 45, 'images/service-fade.webp', 'Favorito', 'Degradado limpio y progresivo a máquina y navaja, adaptado a tu rostro con un acabado definido que aguanta semanas.', 1, 1),
  ('corte-clasico', 'Corte Clásico', 'Corte', 20, 30, 'images/barber-1.webp', 'Clásico', 'Corte con tijera y máquina de proporciones clásicas, contornos limpios en cuello y patillas, y peinado prolijo.', 2, 1),
  ('platinados', 'Platinados', 'Platinado', 60, 90, 'images/service-color.webp', 'Exclusivo', 'Decoloración controlada con protector capilar y matiz silver o blanco platinado uniforme sin maltratar el cabello.', 3, 1),
  ('colorimetria', 'Colorimetría', 'Color', 55, 90, 'images/barber-2.webp', 'Color', 'Coloración profesional, neutralización de subtonos y tonos a medida con acabado brillante y duradero.', 4, 1),
  ('disenos', 'Diseños', 'Diseño', 35, 60, 'images/service-vip.webp', 'Arte', 'Líneas geométricas, tribales y diseños a mano alzada a navaja con simetría milimétrica y contraste marcado.', 5, 1),
  ('barba', 'Barba', 'Barba', 15, 30, 'images/service-beard.webp', 'Perfilado', 'Perfilado y rebaje de barba a máquina y navaja con simetría limpia en mejillas, bigote y contorno del cuello.', 6, 1)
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

UPDATE barbers SET specialties_json = '["Degradados","Diseños","Corte Clásico","Barba"]' WHERE id = 'mateo-vega';
UPDATE barbers SET specialties_json = '["Platinados","Colorimetría","Diseños"]' WHERE id = 'valeria-kruz';
