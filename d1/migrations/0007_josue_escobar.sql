-- ============================================================
--  0007 · Barbero principal: Josue Escobar
--  Actualiza el nombre y la foto del maestro principal en D1.
--  Se conserva el id 'mateo-vega' para no romper reservas previas.
-- ============================================================

UPDATE barbers
   SET name = 'Josue Escobar',
       image = 'images/josue-escobar.webp'
 WHERE id = 'mateo-vega' OR name = 'Mateo Vega';
