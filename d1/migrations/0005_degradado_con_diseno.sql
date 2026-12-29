-- ============================================================
--  BARBERKING - MIGRACIÓN 0005: DEGRADADO CON DISEÑO Y PRECIOS
-- ============================================================

DELETE FROM services WHERE id = 'disenos';

INSERT INTO services (id, name, category, price, duration, image, badge, description, sort_order, is_active) VALUES
  ('degradado-clasico', 'Degradado', 'Degradado', 7, 45, 'images/service-fade.webp', 'Favorito', 'Degradado limpio y progresivo a máquina y navaja, adaptado a tu rostro con un acabado definido que aguanta semanas.', 1, 1),
  ('degradado-diseno', 'Degradado con Diseño', 'Degradado & Arte', 10, 60, 'images/service-vip.webp', 'Diseño', 'Degradado a máquina y navaja combinado con líneas geométricas, tribales o diseños a mano alzada con contraste marcado.', 2, 1),
  ('corte-clasico', 'Corte Clásico', 'Corte', 7, 30, 'images/barber-1.webp', 'Clásico', 'Corte con tijera y máquina de proporciones clásicas, contornos limpios en cuello y patillas, y peinado prolijo.', 3, 1),
  ('platinados', 'Platinados', 'Platinado', 60, 90, 'images/service-color.webp', 'Exclusivo', 'Decoloración controlada con protector capilar y matiz silver o blanco platinado uniforme sin maltratar el cabello.', 4, 1),
  ('colorimetria', 'Colorimetría', 'Color', 55, 90, 'images/barber-2.webp', 'Color', 'Coloración profesional, neutralización de subtonos y tonos a medida con acabado brillante y duradero.', 5, 1),
  ('barba', 'Barba', 'Barba', 5, 30, 'images/service-beard.webp', 'Perfilado', 'Perfilado y rebaje de barba a máquina y navaja con simetría limpia en mejillas, bigote y contorno del cuello.', 6, 1)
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
