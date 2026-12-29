<?php
/**
 * Pestaña: Citas agendadas (filtros, búsqueda y tabla).
 */
$filters = [
    'todas'      => 'Todas',
    'hoy'        => 'Hoy',
    'confirmada' => 'Confirmadas',
    'completada' => 'Completadas',
    'cancelada'  => 'Canceladas',
];
?>
      <!-- PESTAÑA: CITAS -->
      <div id="tabBookings" class="panel-box">
        <div class="toolbar">
          <div class="filter-group" role="group" aria-label="Filtrar citas por estado">
            <?php foreach ($filters as $value => $label): ?>
            <button type="button" class="filter-chip<?= $value === 'todas' ? ' active' : '' ?>" data-filter="<?= h($value) ?>"><?= h($label) ?></button>
            <?php endforeach; ?>
          </div>
          <div class="search-box">
            <?= bk_icon('search', 16) ?>
            <input type="search" id="searchInput" placeholder="Buscar por nombre, código o teléfono…" aria-label="Buscar reservas" />
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código / Fecha</th>
                <th>Cliente</th>
                <th>Servicio / Maestro</th>
                <th>Estado</th>
                <th>Notificaciones</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="bookingsTableBody"></tbody>
          </table>
        </div>
      </div>
