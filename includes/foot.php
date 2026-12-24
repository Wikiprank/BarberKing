<?php
/**
 * Cierre común de página: toast global + scripts + </body></html>.
 * Variable opcional: $footerScripts (string[])
 */
$footerScripts = $footerScripts ?? ['assets/js/config.js', 'assets/js/app.js'];
?>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>

  <?php foreach ($footerScripts as $script): ?>
  <script src="<?= h($script) ?>"></script>
  <?php endforeach; ?>
</body>
</html>
