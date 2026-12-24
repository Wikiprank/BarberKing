<?php
/**
 * BarberKing — Panel del Dueño modular en PHP
 */
require __DIR__ . '/includes/bootstrap.php';

$pageTitle = 'Panel del Dueño — ' . ($bkConfig['brandName'] ?? 'BarberKing');
$pageDescription = 'Panel privado de administración de reservas de BarberKing.';
$isAdmin = true;
$extraHead = <<<HTML
  <style>
    .admin-wrap { padding: 7rem 0 4.5rem; min-height: 100vh; }
    .login-card {
      max-width: 440px;
      margin: 4.5rem auto;
      padding: 2.6rem 2.3rem;
      border-radius: var(--r-xl);
      background: linear-gradient(160deg, rgba(18, 18, 22, 0.94), rgba(10, 10, 13, 0.98));
      border: 1px solid var(--line-gold);
      box-shadow: 0 36px 90px rgba(0,0,0,0.72);
      text-align: center;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1.1rem;
      margin-bottom: 2rem;
    }
    .kpi-card {
      padding: 1.45rem 1.55rem;
      border-radius: var(--r-lg);
      background: var(--bg-card);
      border: 1px solid var(--line);
    }
    .kpi-card small {
      font-family: var(--font-mono);
      color: var(--text-3);
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.16em;
    }
    .kpi-card strong {
      display: block;
      font-family: var(--font-mono);
      font-size: 1.9rem;
      font-weight: 600;
      margin-top: 0.4rem;
    }
    .kpi-card strong.gold { color: var(--gold-bright); }
    .kpi-card strong.ok { color: var(--ok); }
    .tabs-bar {
      display: flex;
      gap: 0.55rem;
      margin-bottom: 1.4rem;
      flex-wrap: wrap;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      padding: 0.65rem 1.2rem;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: var(--bg-glass);
      font-size: 0.84rem;
      font-weight: 500;
      color: var(--text-2);
      cursor: pointer;
      transition: all 0.25s var(--ease);
    }
    .tab-btn:hover { color: var(--text); border-color: var(--line-strong); }
    .tab-btn.active {
      background: var(--gold-soft);
      border-color: var(--line-gold);
      color: var(--gold-bright);
    }
    .panel-box {
      padding: 1.85rem;
      border-radius: var(--r-xl);
      background: var(--bg-card);
      border: 1px solid var(--line);
      backdrop-filter: blur(20px);
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
      margin-bottom: 1.4rem;
    }
    .toolbar input {
      padding: 0.68rem 1.1rem;
      border-radius: 999px;
      background: rgba(255,255,255,0.035);
      border: 1px solid var(--line);
      width: 100%;
      max-width: 320px;
      min-width: 0;
      font-size: 0.86rem;
      outline: none;
    }
    .toolbar input:focus { border-color: var(--gold); }
    .table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    table { width: 100%; border-collapse: collapse; min-width: 820px; }
    th {
      text-align: left;
      font-family: var(--font-mono);
      font-size: 0.68rem;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: var(--text-3);
      padding: 0.85rem 0.75rem;
      border-bottom: 1px solid var(--line);
    }
    td {
      padding: 1.05rem 0.75rem;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      font-size: 0.86rem;
      vertical-align: middle;
    }
    .mini-pills { display: flex; flex-wrap: wrap; gap: 0.3rem; }
    .mini-pill {
      padding: 0.18rem 0.5rem;
      border-radius: 6px;
      font-family: var(--font-mono);
      font-size: 0.62rem;
      font-weight: 600;
      text-transform: uppercase;
    }
    .actions-cell { display: flex; flex-wrap: wrap; gap: 0.35rem; }
    .icon-btn {
      padding: 0.42rem 0.72rem;
      border-radius: 9px;
      border: 1px solid var(--line);
      background: rgba(255,255,255,0.04);
      font-size: 0.75rem;
      cursor: pointer;
      transition: all 0.22s ease;
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
    }
    .icon-btn:hover { border-color: var(--gold); color: var(--gold-bright); }
    .icon-btn.wa { border-color: rgba(37,211,102,0.35); color: #5ef08f; }
    .icon-btn.wa:hover { background: var(--wa-soft); }
    .icon-btn.danger:hover { border-color: var(--err); color: var(--err); }
    .settings-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1.35rem;
    }
    .settings-card {
      padding: 1.55rem;
      border-radius: var(--r-lg);
      background: rgba(255,255,255,0.025);
      border: 1px solid var(--line);
    }
    .settings-card h3 { font-size: 1.05rem; font-weight: 500; margin-bottom: 0.3rem; }
    .settings-card p.hint { font-size: 0.8rem; font-weight: 300; color: var(--text-2); margin-bottom: 1.2rem; }
    .check-row { display: flex; align-items: center; gap: 0.6rem; font-size: 0.86rem; cursor: pointer; }
    .check-row input { width: auto; accent-color: var(--gold); }
    @media (max-width: 960px) {
      .kpi-grid { grid-template-columns: repeat(2, 1fr); }
      .settings-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .admin-wrap { padding: 5.8rem 0 3.5rem; }
      .login-card { margin: 2rem auto; padding: 1.85rem 1.35rem; }
      .panel-box { padding: 1.15rem; border-radius: var(--r-lg); }
      .toolbar input { max-width: none; }
      #adminModeBadge { display: none; }
    }
    @media (max-width: 560px) {
      .kpi-grid { grid-template-columns: 1fr; }
    }
  </style>
HTML;

require __DIR__ . '/includes/head.php';
require __DIR__ . '/includes/navbar.php';
?>

  <main class="container admin-wrap">
    <?php require __DIR__ . '/includes/admin-login.php'; ?>
    <?php require __DIR__ . '/includes/admin-dashboard.php'; ?>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <script src="config.js"></script>
  <script src="admin.js"></script>
</body>
</html>
